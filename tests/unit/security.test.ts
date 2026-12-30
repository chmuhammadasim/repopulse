import { afterEach, describe, expect, it } from "vitest";
import { generateKeyPairSync, createVerify } from "node:crypto";
import { getClientIp, isSameOrigin, readJsonBody } from "@/lib/security/http";
import { rateLimit, resetMemoryRateLimits } from "@/lib/security/rate-limit";
import { hashIdentifier } from "@/lib/security/hash";
import { buildAppJwt } from "@/lib/github/app";
import {
  mergeTrafficSeries,
  dedupePaths,
  dedupeReferrers,
  mapWithConcurrency,
} from "@/lib/analytics/sync";

afterEach(() => {
  resetMemoryRateLimits();
  delete process.env.NEXT_PUBLIC_APP_URL;
});

describe("request security helpers", () => {
  it("extracts client IPs from proxy headers", () => {
    expect(getClientIp(new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" }))).toBe(
      "203.0.113.5",
    );
    expect(getClientIp(new Headers({ "x-real-ip": "198.51.100.9" }))).toBe("198.51.100.9");
    expect(getClientIp(new Headers())).toBe("local");
  });

  it("enforces same-origin checks on mutations", () => {
    expect(isSameOrigin(new Request("https://repopulse.dev/api/x", { method: "POST" }))).toBe(true);
    expect(
      isSameOrigin(
        new Request("https://repopulse.dev/api/x", {
          method: "POST",
          headers: { origin: "https://repopulse.dev" },
        }),
      ),
    ).toBe(true);
    expect(
      isSameOrigin(
        new Request("https://repopulse.dev/api/x", {
          method: "POST",
          headers: { origin: "https://evil.example" },
        }),
      ),
    ).toBe(false);
    expect(
      isSameOrigin(
        new Request("https://repopulse.dev/api/x", {
          method: "POST",
          headers: { "sec-fetch-site": "cross-site" },
        }),
      ),
    ).toBe(false);
    expect(
      isSameOrigin(
        new Request("https://repopulse.dev/api/x", { method: "POST", headers: { origin: "null" } }),
      ),
    ).toBe(false);
    process.env.NEXT_PUBLIC_APP_URL = "https://app.example";
    expect(
      isSameOrigin(
        new Request("http://internal:3000/api/x", {
          method: "POST",
          headers: { origin: "https://app.example" },
        }),
      ),
    ).toBe(true);
  });

  it("parses JSON bodies with content-type and size guards", async () => {
    const ok = await readJsonBody(
      new Request("https://x.test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isPublic: true }),
      }),
    );
    expect(ok).toEqual({ ok: true, data: { isPublic: true } });
    const wrongType = await readJsonBody(
      new Request("https://x.test", {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: "{}",
      }),
    );
    expect(wrongType.ok).toBe(false);
    if (!wrongType.ok) expect(wrongType.status).toBe(415);
    const invalid = await readJsonBody(
      new Request("https://x.test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{",
      }),
    );
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.status).toBe(400);
    const huge = await readJsonBody(
      new Request("https://x.test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ data: "x".repeat(40_000) }),
      }),
    );
    expect(huge.ok).toBe(false);
    if (!huge.ok) expect(huge.status).toBe(413);
  });

  it("hashes identifiers irreversibly", () => {
    const hash = hashIdentifier("203.0.113.5");
    expect(hash).toHaveLength(24);
    expect(hash).not.toContain("203");
    expect(hashIdentifier("203.0.113.5")).toBe(hash);
    expect(hashIdentifier("203.0.113.6")).not.toBe(hash);
  });
});

describe("rate limiting", () => {
  it("allows up to the limit and blocks afterwards", async () => {
    const first = await rateLimit("test", "user-1", { limit: 2, windowMs: 10_000 });
    const second = await rateLimit("test", "user-1", { limit: 2, windowMs: 10_000 });
    const third = await rateLimit("test", "user-1", { limit: 2, windowMs: 10_000 });
    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThan(0);
    const otherUser = await rateLimit("test", "user-2", { limit: 2, windowMs: 10_000 });
    expect(otherUser.allowed).toBe(true);
    const otherScope = await rateLimit("other", "user-1", { limit: 2, windowMs: 10_000 });
    expect(otherScope.allowed).toBe(true);
  });

  it("resets windows after expiry", async () => {
    const first = await rateLimit("short", "u", { limit: 1, windowMs: 15 });
    expect(first.allowed).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 30));
    const next = await rateLimit("short", "u", { limit: 1, windowMs: 15 });
    expect(next.allowed).toBe(true);
  });
});

describe("GitHub App JWT", () => {
  it("creates a verifiable RS256 JWT with the expected claims", () => {
    const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    const now = 1_800_000_000;
    const jwt = buildAppJwt("123456", pem, now);
    const [header, payload, signature] = jwt.split(".");
    expect(header && payload && signature).toBeTruthy();
    const decodedHeader = JSON.parse(Buffer.from(header!, "base64url").toString()) as {
      alg: string;
      typ: string;
    };
    expect(decodedHeader).toEqual({ alg: "RS256", typ: "JWT" });
    const decodedPayload = JSON.parse(Buffer.from(payload!, "base64url").toString()) as {
      iat: number;
      exp: number;
      iss: string;
    };
    expect(decodedPayload.iss).toBe("123456");
    expect(decodedPayload.iat).toBe(now - 60);
    expect(decodedPayload.exp).toBe(now + 540);
    const verifier = createVerify("RSA-SHA256");
    verifier.update(`${header}.${payload}`);
    verifier.end();
    expect(verifier.verify(publicKey, Buffer.from(signature!, "base64url"))).toBe(true);
  });

  it("accepts escaped newlines in PEM keys", () => {
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const pem = privateKey
      .export({ type: "pkcs8", format: "pem" })
      .toString()
      .replace(/\n/g, "\\n");
    const jwt = buildAppJwt("42", pem, 1_800_000_000);
    expect(jwt.split(".")).toHaveLength(3);
  });
});

describe("sync data helpers", () => {
  const views = {
    views: [
      { timestamp: "2026-12-29T00:00:00Z", count: 12, uniques: 8 },
      { timestamp: "2026-12-30T00:00:00Z", count: 20, uniques: 14 },
    ],
  };
  const clones = {
    clones: [
      { timestamp: "2026-12-29T00:00:00Z", count: 3, uniques: 2 },
      { timestamp: "2026-12-30T00:00:00Z", count: 6, uniques: 5 },
    ],
  };

  it("merges daily views and clones into a single point per UTC date", () => {
    const merged = mergeTrafficSeries(views, clones);
    expect(merged).toEqual([
      { date: "2026-12-29", views: 12, uniqueViews: 8, clones: 3, uniqueClones: 2 },
      { date: "2026-12-30", views: 20, uniqueViews: 14, clones: 6, uniqueClones: 5 },
    ]);
  });

  it("is idempotent: upserting the same GitHub response yields the same merged rows", () => {
    const first = mergeTrafficSeries(views, clones);
    const second = mergeTrafficSeries(views, clones);
    expect(second).toEqual(first);
    // A day present only in views still gets a point with zero clones.
    const partial = mergeTrafficSeries(
      { views: [{ timestamp: "2026-12-28T00:00:00Z", count: 5, uniques: 4 }] },
      { clones: [] },
    );
    expect(partial).toEqual([
      { date: "2026-12-28", views: 5, uniqueViews: 4, clones: 0, uniqueClones: 0 },
    ]);
  });

  it("ignores malformed timestamps and clamps negative counts", () => {
    const merged = mergeTrafficSeries(
      {
        views: [
          { timestamp: "garbage", count: 10, uniques: 5 },
          { timestamp: "2026-12-30T00:00:00Z", count: -4, uniques: 2 },
        ],
      },
      { clones: [] },
    );
    expect(merged).toEqual([
      { date: "2026-12-30", views: 0, uniqueViews: 2, clones: 0, uniqueClones: 0 },
    ]);
  });

  it("deduplicates referrers and paths case-insensitively and by path", () => {
    const referrers = dedupeReferrers([
      { referrer: "GitHub.com", count: 5, uniques: 4 },
      { referrer: "github.com", count: 3, uniques: 2 },
      { referrer: "", count: 9, uniques: 9 },
    ]);
    expect(referrers).toEqual([{ referrer: "GitHub.com", count: 8, uniques: 6 }]);
    const paths = dedupePaths([
      { path: "/", title: "Home", count: 10, uniques: 8 },
      { path: "/", title: "Home", count: 2, uniques: 1 },
      { path: "", title: "Empty", count: 1, uniques: 1 },
    ]);
    expect(paths).toEqual([{ path: "/", title: "Home", count: 12, uniques: 9 }]);
  });

  it("runs bounded-concurrency workers and preserves result order", async () => {
    let active = 0;
    let maxActive = 0;
    const results = await mapWithConcurrency([1, 2, 3, 4, 5, 6], 3, async (item) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      return item * 2;
    });
    expect(results).toEqual([2, 4, 6, 8, 10, 12]);
    expect(maxActive).toBeLessThanOrEqual(3);
    expect(maxActive).toBeGreaterThan(1);
    expect(await mapWithConcurrency([], 3, async () => 1)).toEqual([]);
  });
});
