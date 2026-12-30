import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// Keep these route tests independent of Auth.js (which expects a Next.js
// request scope). requireApiUser is emulated with the same contract.
const authState = vi.hoisted(() => ({ authenticated: false }));

vi.mock("@/lib/api-auth", () => ({
  requireApiUser: vi.fn(async () => {
    if (!process.env.DATABASE_URL) {
      return {
        ok: false,
        response: new Response(
          JSON.stringify({ error: "Connected mode is not configured on this server" }),
          {
            status: 503,
            headers: { "Cache-Control": "no-store", "Content-Type": "application/json" },
          },
        ),
      };
    }
    if (!authState.authenticated) {
      return {
        ok: false,
        response: new Response(JSON.stringify({ error: "Authentication required" }), {
          status: 401,
          headers: { "Cache-Control": "no-store", "Content-Type": "application/json" },
        }),
      };
    }
    return { ok: true, userId: "user-1", githubLogin: "octocat" };
  }),
}));

import { POST as cronPOST, GET as cronGET } from "@/app/api/cron/sync/route";
import { POST as webhookPOST } from "@/app/api/webhooks/github/route";
import { GET as installationsGET } from "@/app/api/installations/route";
import { DELETE as installationDELETE } from "@/app/api/installations/[id]/route";
import { POST as syncPOST } from "@/app/api/installations/[id]/sync/route";
import { PATCH as privacyPATCH } from "@/app/api/repositories/[id]/privacy/route";
import { DELETE as accountDELETE } from "@/app/api/account/route";
import { signWebhookPayload } from "@/lib/security/webhook";

function request(
  url: string,
  init: { method?: string; headers?: Record<string, string>; body?: string } = {},
): NextRequest {
  return new NextRequest(url, init);
}

beforeEach(() => {
  authState.authenticated = false;
  delete process.env.CRON_SECRET;
  delete process.env.GITHUB_WEBHOOK_SECRET;
  delete process.env.DATABASE_URL;
  delete process.env.GITHUB_APP_ID;
  delete process.env.GITHUB_APP_PRIVATE_KEY;
  delete process.env.GITHUB_APP_SLUG;
});

afterEach(() => {
  delete process.env.CRON_SECRET;
  delete process.env.GITHUB_WEBHOOK_SECRET;
  delete process.env.DATABASE_URL;
});

describe("scheduler endpoint /api/cron/sync", () => {
  it("requires CRON_SECRET to be configured", async () => {
    const response = await cronPOST(
      request("http://localhost:3000/api/cron/sync", { method: "POST" }),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Scheduler secret is not configured" });
  });

  it("rejects missing or wrong bearer secrets with 401", async () => {
    process.env.CRON_SECRET = "super-secret-cron-value";
    const missing = await cronGET(request("http://localhost:3000/api/cron/sync"));
    expect(missing.status).toBe(401);
    const wrong = await cronPOST(
      request("http://localhost:3000/api/cron/sync", {
        method: "POST",
        headers: { authorization: "Bearer wrong-secret" },
      }),
    );
    expect(wrong.status).toBe(401);
    const wrongHeader = await cronPOST(
      request("http://localhost:3000/api/cron/sync", {
        method: "POST",
        headers: { "x-cron-secret": "wrong" },
      }),
    );
    expect(wrongHeader.status).toBe(401);
  });

  it("accepts the correct bearer secret and reports missing database configuration", async () => {
    process.env.CRON_SECRET = "super-secret-cron-value";
    const response = await cronGET(
      request("http://localhost:3000/api/cron/sync", {
        headers: { authorization: "Bearer super-secret-cron-value" },
      }),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Database is not configured" });
  });

  it("accepts the x-cron-secret header and reports missing GitHub App configuration", async () => {
    process.env.CRON_SECRET = "super-secret-cron-value";
    process.env.DATABASE_URL = "postgresql://user:pass@127.0.0.1:1/repopulse";
    const response = await cronPOST(
      request("http://localhost:3000/api/cron/sync", {
        method: "POST",
        headers: { "x-cron-secret": "super-secret-cron-value" },
      }),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "GitHub App is not configured" });
  });
});

describe("GitHub webhook endpoint", () => {
  const SECRET = "webhook-secret-value";

  it("refuses to process anything when the webhook secret is missing", async () => {
    const response = await webhookPOST(
      request("http://localhost:3000/api/webhooks/github", {
        method: "POST",
        headers: { "x-github-event": "ping" },
        body: "{}",
      }),
    );
    expect(response.status).toBe(503);
  });

  it("verifies signatures before parsing and answers ping deliveries", async () => {
    process.env.GITHUB_WEBHOOK_SECRET = SECRET;
    const body = JSON.stringify({ zen: "Keep it logically awesome." });
    const unsigned = await webhookPOST(
      request("http://localhost:3000/api/webhooks/github", {
        method: "POST",
        headers: { "x-github-event": "ping", "content-type": "application/json" },
        body,
      }),
    );
    expect(unsigned.status).toBe(401);

    const tampered = await webhookPOST(
      request("http://localhost:3000/api/webhooks/github", {
        method: "POST",
        headers: {
          "x-github-event": "ping",
          "x-hub-signature-256": signWebhookPayload(body, SECRET),
        },
        body: `${body} `,
      }),
    );
    expect(tampered.status).toBe(401);

    const valid = await webhookPOST(
      request("http://localhost:3000/api/webhooks/github", {
        method: "POST",
        headers: {
          "x-github-event": "ping",
          "x-hub-signature-256": signWebhookPayload(body, SECRET),
        },
        body,
      }),
    );
    expect(valid.status).toBe(200);
    expect(await valid.json()).toEqual({ ok: true, pong: true });
  });

  it("rejects malformed JSON after signature verification and reports missing database", async () => {
    process.env.GITHUB_WEBHOOK_SECRET = SECRET;
    const invalidJson = "{not-json";
    const bad = await webhookPOST(
      request("http://localhost:3000/api/webhooks/github", {
        method: "POST",
        headers: {
          "x-github-event": "installation",
          "x-hub-signature-256": signWebhookPayload(invalidJson, SECRET),
        },
        body: invalidJson,
      }),
    );
    expect(bad.status).toBe(400);

    const body = JSON.stringify({ action: "created" });
    const noDb = await webhookPOST(
      request("http://localhost:3000/api/webhooks/github", {
        method: "POST",
        headers: {
          "x-github-event": "installation",
          "x-hub-signature-256": signWebhookPayload(body, SECRET),
        },
        body,
      }),
    );
    expect(noDb.status).toBe(503);
  });
});

describe("authenticated API guards", () => {
  it("returns 503 for dashboard APIs when connected mode is not configured", async () => {
    const response = await installationsGET(request("http://localhost:3000/api/installations"));
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      error: "Connected mode is not configured on this server",
    });
  });

  it("rejects cross-origin mutations before authentication or database work", async () => {
    const sync = await syncPOST(
      request("http://localhost:3000/api/installations/clx1234567890/sync", {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
      { params: Promise.resolve({ id: "clx1234567890" }) },
    );
    expect(sync.status).toBe(403);
    expect(await sync.json()).toEqual({ error: "Cross-origin request rejected" });

    const disconnect = await installationDELETE(
      request("http://localhost:3000/api/installations/clx1234567890", {
        method: "DELETE",
        headers: { origin: "https://evil.example" },
      }),
      { params: Promise.resolve({ id: "clx1234567890" }) },
    );
    expect(disconnect.status).toBe(403);

    const privacy = await privacyPATCH(
      request("http://localhost:3000/api/repositories/clx1234567890/privacy", {
        method: "PATCH",
        headers: { origin: "https://evil.example", "content-type": "application/json" },
        body: JSON.stringify({ isPublic: true }),
      }),
      { params: Promise.resolve({ id: "clx1234567890" }) },
    );
    expect(privacy.status).toBe(403);

    const account = await accountDELETE(
      request("http://localhost:3000/api/account", {
        method: "DELETE",
        headers: { origin: "https://evil.example" },
      }),
    );
    expect(account.status).toBe(403);
  });

  it("rejects unauthenticated same-origin mutations", async () => {
    const sync = await syncPOST(
      request("http://localhost:3000/api/installations/clx1234567890/sync", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
      }),
      { params: Promise.resolve({ id: "clx1234567890" }) },
    );
    expect(sync.status).toBe(503);

    process.env.DATABASE_URL = "postgresql://user:pass@127.0.0.1:1/repopulse";
    const unauth = await syncPOST(
      request("http://localhost:3000/api/installations/clx1234567890/sync", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
      }),
      { params: Promise.resolve({ id: "clx1234567890" }) },
    );
    expect(unauth.status).toBe(401);
    expect(await unauth.json()).toEqual({ error: "Authentication required" });
  });

  it("validates JSON content type and ids for authenticated mutations before touching the database", async () => {
    process.env.DATABASE_URL = "postgresql://user:pass@127.0.0.1:1/repopulse";
    authState.authenticated = true;

    const wrongType = await privacyPATCH(
      request("http://localhost:3000/api/repositories/clx1234567890/privacy", {
        method: "PATCH",
        headers: { origin: "http://localhost:3000", "content-type": "text/plain" },
        body: "{}",
      }),
      { params: Promise.resolve({ id: "clx1234567890" }) },
    );
    expect(wrongType.status).toBe(415);

    const invalidId = await privacyPATCH(
      request("http://localhost:3000/api/repositories/not%20valid/privacy", {
        method: "PATCH",
        headers: { origin: "http://localhost:3000", "content-type": "application/json" },
        body: JSON.stringify({ isPublic: true }),
      }),
      { params: Promise.resolve({ id: "not valid" }) },
    );
    expect(invalidId.status).toBe(404);

    const invalidBody = await privacyPATCH(
      request("http://localhost:3000/api/repositories/clx1234567890/privacy", {
        method: "PATCH",
        headers: { origin: "http://localhost:3000", "content-type": "application/json" },
        body: JSON.stringify({ isPublic: "yes" }),
      }),
      { params: Promise.resolve({ id: "clx1234567890" }) },
    );
    expect(invalidBody.status).toBe(400);

    const invalidSyncId = await syncPOST(
      request("http://localhost:3000/api/installations/bad%20id/sync", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
      }),
      { params: Promise.resolve({ id: "bad id" }) },
    );
    expect(invalidSyncId.status).toBe(404);
  });
});
