import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { clearMemoryCache } from "@/lib/cache";
import { resetMemoryRateLimits } from "@/lib/security/rate-limit";
import { GET as trendingGET } from "@/app/api/trending/route";
import { GET as mostClonedGET } from "@/app/api/most-cloned/route";
import { GET as hiddenGemsGET } from "@/app/api/hidden-gems/route";
import { GET as yearReviewGET } from "@/app/api/year-review/route";
import { GET as streakGET } from "@/app/api/streak/route";
import { GET as discoveryGET } from "@/app/api/discovery/route";
import { GET as qrGET } from "@/app/api/qr/route";
import { GET as portfolioGET } from "@/app/api/portfolio/route";
import { assertWellFormedSvg } from "../helpers";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const userPayload = {
  login: "octocat",
  id: 583231,
  avatar_url: "https://avatars.githubusercontent.com/u/583231",
  html_url: "https://github.com/octocat",
  name: "The Octocat",
  company: "@github",
  blog: "https://github.blog",
  location: "San Francisco",
  bio: "GitHub mascot",
  public_repos: 2,
  followers: 15432,
  following: 9,
  created_at: "2011-01-25T18:44:36Z",
  updated_at: "2026-12-01T00:00:00Z",
};

const repoPayload = (overrides: Record<string, unknown> = {}) => ({
  id: 1296269,
  name: "Hello-World",
  full_name: "octocat/Hello-World",
  private: false,
  owner: { login: "octocat", id: 583231 },
  html_url: "https://github.com/octocat/Hello-World",
  description: "My first repository on GitHub!",
  fork: false,
  archived: false,
  created_at: "2011-01-26T19:01:12Z",
  updated_at: "2026-12-20T10:00:00Z",
  pushed_at: "2026-12-20T10:00:00Z",
  homepage: "https://example.com",
  stargazers_count: 3200,
  language: "TypeScript",
  forks_count: 2900,
  open_issues_count: 12,
  default_branch: "main",
  ...overrides,
});

function installFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const raw =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const url = new URL(raw);
      if (url.hostname === "api.github.com" && url.pathname === "/users/octocat") {
        return json(userPayload);
      }
      if (url.hostname === "api.github.com" && url.pathname === "/users/octocat/repos") {
        return json([
          repoPayload({ stargazers_count: 12 }),
          repoPayload({
            id: 2,
            name: "Spoon-Knife",
            full_name: "octocat/Spoon-Knife",
            stargazers_count: 12900,
          }),
        ]);
      }
      if (url.hostname === "api.github.com" && url.pathname === "/repos/octocat/Hello-World") {
        return json(repoPayload());
      }
      return json({ message: "Not Found" }, 404);
    }),
  );
}

function req(path: string): NextRequest {
  return new NextRequest(`http://localhost:3000${path}`);
}

beforeEach(() => {
  clearMemoryCache();
  resetMemoryRateLimits();
  delete process.env.DATABASE_URL;
  delete process.env.GITHUB_TOKEN;
  delete process.env.GITHUB_APP_ID;
  delete process.env.UPSTASH_REDIS_REST_URL;
  installFetch();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("new public SVG endpoints", () => {
  it("renders trending, discovery and portfolio cards from public GitHub data", async () => {
    for (const [handler, path] of [
      [trendingGET, "/api/trending?username=octocat"],
      [discoveryGET, "/api/discovery?username=octocat"],
      [portfolioGET, "/api/portfolio?username=octocat"],
    ] as const) {
      const response = await handler(req(path));
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("image/svg+xml; charset=utf-8");
      const svg = await response.text();
      assertWellFormedSvg(svg);
      expect(svg).toContain("octocat");
    }
  });

  it("renders connected cards with honest empty states when no database is configured", async () => {
    for (const [handler, path] of [
      [mostClonedGET, "/api/most-cloned?username=octocat"],
      [hiddenGemsGET, "/api/hidden-gems?username=octocat"],
      [yearReviewGET, "/api/year-review?username=octocat&year=2026"],
      [streakGET, "/api/streak?username=octocat"],
    ] as const) {
      const response = await handler(req(path));
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      const svg = await response.text();
      assertWellFormedSvg(svg);
      expect(svg).not.toContain("NaN");
    }
  });

  it("renders QR cards without calling GitHub and validates targets", async () => {
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    const before = fetchMock.mock.calls.length;
    const response = await qrGET(req("/api/qr?username=octocat&repo=Hello-World"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("s-maxage=3600");
    const svg = await response.text();
    assertWellFormedSvg(svg);
    expect(svg).toContain("<path");
    expect(svg).not.toContain("rp-keep");
    expect(fetchMock.mock.calls.length).toBe(before);

    const custom = await qrGET(req("/api/qr?username=octocat&url=https%3A%2F%2Fexample.com"));
    expect(custom.status).toBe(200);
    expect(await custom.text()).toContain("example.com");

    const invalid = await qrGET(req("/api/qr?username=octocat&url=javascript%3Aalert(1)"));
    expect(invalid.status).toBe(400);
    const missing = await qrGET(req("/api/qr"));
    expect(missing.status).toBe(400);
  });

  it("validates year and returns repo-not-found for discovery", async () => {
    const badYear = await yearReviewGET(req("/api/year-review?username=octocat&year=1999"));
    expect(badYear.status).toBe(400);
    const badUrl = await qrGET(req("/api/qr?username=octocat&url=ftp%3A%2F%2Fexample.com"));
    expect(badUrl.status).toBe(400);

    const missingRepo = await discoveryGET(req("/api/discovery?username=octocat&repo=ghost"));
    expect(missingRepo.status).toBe(404);
    expect(await missingRepo.text()).toContain("Repository not found");
  });

  it("renders RTL Arabic cards with mirroring and intact QR modules", async () => {
    const response = await qrGET(req("/api/qr?username=octocat&locale=ar"));
    expect(response.status).toBe(200);
    const svg = await response.text();
    assertWellFormedSvg(svg);
    expect(svg).toContain("scale(-1 1)");
    expect(svg).not.toContain("rp-keep");
  });
});
