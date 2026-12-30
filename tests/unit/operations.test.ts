import { describe, expect, it, vi } from "vitest";
import {
  BASE_RETRY_DELAY_MS,
  MAX_RETRY_DELAY_MS,
  failureTransition,
  retryBackoffMs,
} from "@/lib/analytics/queue";
import {
  amzDate,
  archiveRepositorySnapshot,
  buildArchiveKey,
  signS3PutObject,
  type ArchivePayload,
  type ArchiveS3Config,
} from "@/lib/archive/s3";

const config: ArchiveS3Config = {
  endpoint: "https://s3.example.com/base/",
  bucket: "my-bucket",
  region: "us-east-1",
  accessKeyId: "AKIAEXAMPLE",
  secretAccessKey: "super-secret-key",
  prefix: "rp",
};

const payload: ArchivePayload = {
  repository: {
    fullName: "acme/widget",
    name: "widget",
    owner: "acme",
    private: true,
    stars: 12,
    forks: 3,
    language: "TypeScript",
  },
  syncedAt: "2026-12-30T10:00:00.000Z",
  traffic: [{ date: "2026-12-30", views: 40, uniqueViews: 25, clones: 9, uniqueClones: 6 }],
  referrers: [{ referrer: "github.com", count: 5, uniques: 4 }],
  paths: [{ path: "/acme/widget", title: "Widget", count: 7, uniques: 6 }],
};

describe("sync queue retries", () => {
  it("uses the documented 1m, 5m, 15m, then 30m backoff cap", () => {
    expect(BASE_RETRY_DELAY_MS).toBe(60_000);
    expect(MAX_RETRY_DELAY_MS).toBe(30 * 60_000);
    expect([1, 2, 3, 4, 5, 20].map(retryBackoffMs)).toEqual([
      60_000, 300_000, 900_000, 1_800_000, 1_800_000, 1_800_000,
    ]);
    expect(retryBackoffMs(0)).toBe(60_000);
    expect(retryBackoffMs(-4)).toBe(60_000);
    expect(retryBackoffMs(2.9)).toBe(300_000);
  });

  it("schedules retries and dead-letters once attempts reach the limit", () => {
    const now = new Date("2026-12-30T12:00:00.000Z");
    const first = failureTransition(0, 3, "timeout", now);
    expect(first).toEqual({
      status: "RETRYING",
      attempts: 1,
      nextAttemptAt: new Date(now.getTime() + 60_000),
      lastError: "timeout",
    });

    const second = failureTransition(1, 3, "timeout again", now);
    expect(second.status).toBe("RETRYING");
    expect(second.attempts).toBe(2);
    expect(second.nextAttemptAt.getTime() - now.getTime()).toBe(5 * 60_000);

    const dead = failureTransition(2, 3, "x".repeat(2_000), now);
    expect(dead.status).toBe("DEAD_LETTER");
    expect(dead.attempts).toBe(3);
    expect(dead.nextAttemptAt).toBe(now);
    expect(dead.lastError).toHaveLength(1000);

    expect(failureTransition(0, 0, "bad config", now)).toMatchObject({
      status: "DEAD_LETTER",
      attempts: 1,
    });
  });
});

describe("S3 traffic archive", () => {
  it("formats AMZ timestamps deterministically", () => {
    expect(amzDate(new Date("2026-12-30T12:34:56.789Z"))).toEqual({
      amzDate: "20261230T123456Z",
      dateStamp: "20261230",
    });
  });

  it("builds safe, prefixed object keys", () => {
    expect(buildArchiveKey("rp", "acme", "widget", "2026-12-30")).toBe(
      "rp/acme/widget/2026-12-30.json",
    );
    expect(buildArchiveKey("/traffic/2026/", "Muhammad Asim", "my repo", "2026-12-30")).toBe(
      "traffic/2026/Muhammad_Asim/my_repo/2026-12-30.json",
    );
    expect(buildArchiveKey("", "acme", "widget", "2026-12-30")).toBe("acme/widget/2026-12-30.json");
  });

  it("signs path-style SigV4 PUT requests without leaking the secret", () => {
    const signed = signS3PutObject(
      config,
      "rp/acme/widget/2026-12-30.json",
      '{"hello":"world"}',
      new Date("2026-12-30T12:34:56.789Z"),
    );
    expect(signed.url).toBe("https://s3.example.com/base/my-bucket/rp/acme/widget/2026-12-30.json");
    expect(signed.headers["content-type"]).toBe("application/json");
    expect(signed.headers["x-amz-date"]).toBe("20261230T123456Z");
    expect(signed.headers["x-amz-content-sha256"]).toBe(
      "93a23971a914e5eacbf0a8d25154cda309c3c1c72fbb9914d47c60f3cb681588",
    );
    expect(signed.headers.Authorization).toContain(
      "Credential=AKIAEXAMPLE/20261230/us-east-1/s3/aws4_request",
    );
    expect(signed.headers.Authorization).toContain(
      "SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date",
    );
    expect(signed.headers.Authorization).toMatch(/Signature=[0-9a-f]{64}$/);
    expect(signed.headers.Authorization).not.toContain("super-secret-key");

    const other = signS3PutObject(
      config,
      "rp/acme/widget/2026-12-30.json",
      '{"hello":"other"}',
      new Date("2026-12-30T12:34:56.789Z"),
    );
    expect(other.headers.Authorization).not.toBe(signed.headers.Authorization);
  });

  it("skips archival when unconfigured without calling fetch", async () => {
    const fetchImpl = vi.fn();
    await expect(
      archiveRepositorySnapshot(payload, { config: null, fetchImpl: fetchImpl as typeof fetch }),
    ).resolves.toEqual({ archived: false, reason: "not_configured" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("uploads one dated snapshot and reports the archiving key", async () => {
    const now = new Date("2026-12-30T10:00:00.000Z");
    const fetchImpl = vi.fn().mockResolvedValue(new Response("", { status: 200 }));
    await expect(
      archiveRepositorySnapshot(payload, { now, config, fetchImpl: fetchImpl as typeof fetch }),
    ).resolves.toEqual({ archived: true, key: "rp/acme/widget/2026-12-30.json" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://s3.example.com/base/my-bucket/rp/acme/widget/2026-12-30.json");
    expect(init.method).toBe("PUT");
    expect(init.body).toBe(JSON.stringify(payload));
    expect((init.headers as Record<string, string>).Authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=AKIAEXAMPLE\/20261230\/us-east-1\/s3\/aws4_request/,
    );
  });

  it("logs archive failures without throwing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const failedStatus = vi.fn().mockResolvedValue(new Response("", { status: 500 }));
    await expect(
      archiveRepositorySnapshot(payload, {
        config,
        fetchImpl: failedStatus as typeof fetch,
      }),
    ).resolves.toEqual({ archived: false, reason: "failed" });
    const networkError = vi.fn().mockRejectedValue(new Error("offline"));
    await expect(
      archiveRepositorySnapshot(payload, { config, fetchImpl: networkError as typeof fetch }),
    ).resolves.toEqual({ archived: false, reason: "failed" });
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
