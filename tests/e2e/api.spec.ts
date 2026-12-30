import { expect, test } from "@playwright/test";

test.describe("public SVG API", () => {
  test("returns an embeddable SVG card with cache headers and ETag support", async ({
    request,
  }) => {
    const response = await request.get(
      "/api/stats?username=octocat&theme=github-dark&layout=detailed",
    );
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/svg+xml");
    expect(response.headers()["cache-control"]).toContain("s-maxage=3600");
    expect(response.headers()["x-content-type-options"]).toBe("nosniff");
    const etag = response.headers()["etag"] ?? "";
    expect(etag).toBeTruthy();
    const body = await response.text();
    expect(body.startsWith("<svg")).toBe(true);
    expect(body).toContain('xmlns="http://www.w3.org/2000/svg"');
    // Real public data, or a graceful rate-limit notice when GitHub's quota is exhausted.
    expect(body).toMatch(/octocat|GitHub rate limit reached|Temporarily unavailable/i);
    expect(body).toContain("Powered by RepoPulse");

    const cached = await request.get(
      "/api/stats?username=octocat&theme=github-dark&layout=detailed",
      {
        headers: { "If-None-Match": etag },
      },
    );
    expect(cached.status()).toBe(304);
    expect(await cached.text()).toBe("");
  });

  test("returns graceful SVG error cards for invalid input", async ({ request }) => {
    const invalid = await request.get("/api/stats?username=bad%20name");
    expect(invalid.status()).toBe(400);
    expect(invalid.headers()["content-type"]).toContain("image/svg+xml");
    expect(await invalid.text()).toContain("Invalid card configuration");

    const badColor = await request.get("/api/stats?username=octocat&bg_color=<script>");
    expect(badColor.status()).toBe(400);
    const badColorBody = await badColor.text();
    expect(badColorBody).toContain("Invalid card configuration");
    expect(badColorBody).not.toContain("<script>");

    const missing = await request.get("/api/badge");
    expect(missing.status()).toBe(400);
  });

  test("explains missing connected analytics without fabricating traffic", async ({ request }) => {
    const response = await request.get("/api/traffic?username=octocat");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/svg+xml");
    expect(response.headers()["cache-control"]).toBe("no-store");
    const body = await response.text();
    expect(body).toContain("Traffic analytics not connected");
    expect(body).not.toMatch(/\d+(\.\d+)?k?\s+views/i);

    const badge = await request.get("/api/badge?username=octocat&type=views");
    expect(badge.status()).toBe(200);
    expect(await badge.text()).toContain("not connected");
  });

  test("serves themes and health JSON", async ({ request }) => {
    const themes = await request.get("/api/themes");
    expect(themes.status()).toBe(200);
    const themeBody = (await themes.json()) as { themes: Array<{ id: string }> };
    expect(themeBody.themes).toHaveLength(15);
    expect(themeBody.themes.map((theme) => theme.id)).toContain("cyberpunk");

    const health = await request.get("/api/health");
    expect([200, 503]).toContain(health.status());
    const healthBody = (await health.json()) as { service: string; checks: Record<string, string> };
    expect(healthBody.service).toBe("repopulse");
    expect(healthBody.checks).toBeTruthy();
  });

  test("serves new card endpoints and protects v1/member APIs", async ({ request }) => {
    const qr = await request.get("/api/qr?username=octocat&locale=ar&theme=github-dark");
    expect(qr.status()).toBe(200);
    expect(qr.headers()["content-type"]).toContain("image/svg+xml");
    const qrBody = await qr.text();
    expect(qrBody).toContain("scale(-1 1)");
    expect(qrBody).not.toContain("rp-keep");

    const discovery = await request.get("/api/discovery?username=octocat&theme=github-dark");
    expect(discovery.status()).toBe(200);
    const discoveryBody = await discovery.text();
    expect(discoveryBody.startsWith("<svg")).toBe(true);
    expect(discoveryBody).toMatch(/octocat|rate limit|Temporarily unavailable/i);

    const trending = await request.get("/api/trending?username=octocat&theme=github-dark");
    expect(trending.status()).toBe(200);
    expect((await trending.text()).startsWith("<svg")).toBe(true);

    const invalidYear = await request.get("/api/year-review?username=octocat&year=1999");
    expect(invalidYear.status()).toBe(400);

    const v1 = await request.get("/api/v1/me");
    expect([401, 503]).toContain(v1.status());
    const keys = await request.get("/api/api-keys");
    expect([401, 503]).toContain(keys.status());
    const members = await request.get("/api/installations/not-a-real-id/members");
    expect([401, 404, 503]).toContain(members.status());
  });

  test("protects operational and dashboard endpoints", async ({ request }) => {
    const cron = await request.post("/api/cron/sync");
    expect([401, 503]).toContain(cron.status());
    const installations = await request.get("/api/installations");
    expect([401, 503]).toContain(installations.status());
    const webhook = await request.post("/api/webhooks/github", {
      headers: { "x-github-event": "ping" },
      data: "{}",
    });
    expect([401, 503]).toContain(webhook.status());
  });
});
