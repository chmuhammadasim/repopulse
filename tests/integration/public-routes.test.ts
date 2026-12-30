import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { clearMemoryCache } from "@/lib/cache";
import { resetMemoryRateLimits } from "@/lib/security/rate-limit";
import { GET as statsGET } from "@/app/api/stats/route";
import { GET as trafficGET } from "@/app/api/traffic/route";
import { GET as repoGET } from "@/app/api/repo/route";
import { GET as graphGET } from "@/app/api/graph/route";
import { GET as growthGET } from "@/app/api/growth/route";
import { GET as weeklyGET } from "@/app/api/weekly/route";
import { GET as heatmapGET } from "@/app/api/heatmap/route";
import { GET as badgeGET } from "@/app/api/badge/route";
import { GET as topReposGET } from "@/app/api/top-repos/route";
import { GET as referrersGET } from "@/app/api/referrers/route";
import { GET as popularGET } from "@/app/api/popular/route";
import { GET as compareGET } from "@/app/api/compare/route";
import { GET as languagesGET } from "@/app/api/languages/route";
import { GET as starsGET } from "@/app/api/stars/route";
import { GET as impactGET } from "@/app/api/impact/route";
import { GET as profileGET } from "@/app/api/profile/route";
import { GET as themesGET } from "@/app/api/themes/route";
import { GET as healthGET } from "@/app/api/health/route";

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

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
  public_repos: 8,
  public_gists: 0,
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
  created_at: "2011-01-26T19:01:12Z",
  updated_at: "2026-12-20T10:00:00Z",
  pushed_at: "2026-12-20T10:00:00Z",
  homepage: null,
  size: 100,
  stargazers_count: 3200,
  watchers_count: 3200,
  language: "TypeScript",
  forks_count: 2900,
  open_issues_count: 1200,
  default_branch: "master",
  subscribers_count: 1400,
  ...overrides,
});

const reposPayload = [
  repoPayload(),
  repoPayload({
    id: 1300192,
    name: "Spoon-Knife",
    full_name: "octocat/Spoon-Knife",
    language: "HTML",
    stargazers_count: 12900,
    forks_count: 145000,
    subscribers_count: 900,
    open_issues_count: 20,
  }),
  repoPayload({
    id: 1781356,
    name: "linguist",
    full_name: "octocat/linguist",
    language: "Ruby",
    fork: true,
    stargazers_count: 4500,
    forks_count: 1800,
  }),
];

type FetchHandler = (url: URL, init?: RequestInit) => Response | Promise<Response>;

let fetchMock: ReturnType<typeof vi.fn>;

function installFetch(overrides: Record<string, FetchHandler> = {}) {
  fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const url = new URL(raw);
    for (const [pattern, handler] of Object.entries(overrides)) {
      if (raw.includes(pattern)) return handler(url, init);
    }
    if (url.hostname === "api.github.com" && url.pathname === "/users/octocat") {
      return json(userPayload);
    }
    if (url.hostname === "api.github.com" && url.pathname === "/users/octocat/repos") {
      return json(reposPayload);
    }
    if (url.hostname === "api.github.com" && url.pathname === "/repos/octocat/Hello-World") {
      return json(repoPayload());
    }
    if (url.hostname === "api.github.com" && url.pathname === "/repos/octocat/Spoon-Knife") {
      return json(reposPayload[1]);
    }
    return json({ message: "Not Found" }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
}

function req(path: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(`http://localhost:3000${path}`, { headers });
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

describe("guest SVG endpoints", () => {
  it("renders /api/stats from real mocked GitHub data with cache headers and ETag", async () => {
    const response = await statsGET(req("/api/stats?username=octocat&layout=detailed"));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/svg+xml; charset=utf-8");
    expect(response.headers.get("cache-control")).toContain("s-maxage=3600");
    expect(response.headers.get("cache-control")).toContain("stale-while-revalidate=86400");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    const etag = response.headers.get("etag");
    expect(etag).toMatch(/^W\/".+"$/);
    const svg = await response.text();
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("octocat");
    expect(svg).toContain("Followers");
    expect(svg).toContain("Developer Impact Score");
    expect(svg).not.toContain("Traffic analytics not connected");

    // Conditional request returns 304 with no body.
    const cached = await statsGET(
      req("/api/stats?username=octocat&layout=detailed", { "if-none-match": etag! }),
    );
    expect(cached.status).toBe(304);
    expect(await cached.text()).toBe("");
    expect(cached.headers.get("etag")).toBe(etag);
  });

  it("coalesces and caches public GitHub requests", async () => {
    const [a, b] = await Promise.all([
      statsGET(req("/api/stats?username=octocat")),
      statsGET(req("/api/stars?username=octocat")),
    ]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    await Promise.all([a.text(), b.text()]);
    const callsAfterFirst = fetchMock.mock.calls.length;
    expect(callsAfterFirst).toBeLessThanOrEqual(2);

    const c = await statsGET(req("/api/stats?username=octocat&theme=dracula"));
    await c.text();
    expect(fetchMock.mock.calls.length).toBe(callsAfterFirst);
  });

  it("returns a 400 SVG error card for invalid parameters without calling GitHub", async () => {
    const before = fetchMock.mock.calls.length;
    const response = await statsGET(req("/api/stats?username=bad%20name"));
    expect(response.status).toBe(400);
    expect(response.headers.get("content-type")).toBe("image/svg+xml; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("no-store");
    const svg = await response.text();
    expect(svg).toContain("Invalid card configuration");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(fetchMock.mock.calls.length).toBe(before);

    const badColor = await statsGET(req("/api/stats?username=octocat&bg_color=red"));
    expect(badColor.status).toBe(400);
    expect(await badColor.text()).toContain("bg_color");

    const missingUser = await statsGET(req("/api/stats?theme=dark"));
    expect(missingUser.status).toBe(400);
  });

  it("renders localized and themed cards", async () => {
    const response = await statsGET(
      req("/api/stats?username=octocat&theme=nord&locale=de&format=full"),
    );
    const svg = await response.text();
    expect(svg).toContain("#2e3440");
    expect(svg).toContain("GitHub-Analysen");
    expect(svg).toContain("15.432");
  });

  it("returns 404 when GitHub reports the user or repository does not exist", async () => {
    const user = await statsGET(req("/api/stats?username=ghost-user"));
    expect(user.status).toBe(404);
    expect(user.headers.get("cache-control")).toBe("no-store");
    expect(await user.text()).toContain("GitHub user not found");

    const repo = await repoGET(req("/api/repo?username=octocat&repo=does-not-exist"));
    expect(repo.status).toBe(404);
    expect(await repo.text()).toContain("Repository not found");
  });

  it("renders graceful notices for upstream rate limits and outages", async () => {
    installFetch({
      "/users/ratelimited-user": () =>
        json({ message: "API rate limit exceeded" }, 403, {
          "x-ratelimit-remaining": "0",
          "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 3600),
        }),
    });
    const limited = await statsGET(req("/api/stats?username=ratelimited-user"));
    expect(limited.status).toBe(200);
    expect(limited.headers.get("cache-control")).toBe("no-store");
    expect(await limited.text()).toContain("GitHub rate limit reached");

    installFetch({ "/users/broken-user": () => json({ message: "boom" }, 500) });
    const broken = await statsGET(req("/api/stats?username=broken-user"));
    expect(broken.status).toBe(200);
    const svg = await broken.text();
    expect(svg).toContain("Temporarily unavailable");
    expect(svg).not.toContain("boom");
    expect(svg).not.toContain("stack");
  });

  it("renders connected-only endpoints as honest notices in guest mode", async () => {
    for (const path of [
      "/api/traffic?username=octocat",
      "/api/graph?username=octocat",
      "/api/growth?username=octocat",
      "/api/weekly?username=octocat",
      "/api/heatmap?username=octocat",
      "/api/referrers?username=octocat",
      "/api/popular?username=octocat",
    ]) {
      const response = await (path.startsWith("/api/traffic")
        ? trafficGET(req(path))
        : path.startsWith("/api/graph")
          ? graphGET(req(path))
          : path.startsWith("/api/growth")
            ? growthGET(req(path))
            : path.startsWith("/api/weekly")
              ? weeklyGET(req(path))
              : path.startsWith("/api/heatmap")
                ? heatmapGET(req(path))
                : path.startsWith("/api/referrers")
                  ? referrersGET(req(path))
                  : popularGET(req(path)));
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      const svg = await response.text();
      expect(svg).toContain("Traffic analytics not connected");
      expect(svg).not.toMatch(/\d+ views/);
    }
  });

  it("renders public repo fallback, star badges, top repos, languages and comparison", async () => {
    const repo = await repoGET(req("/api/repo?username=octocat&repo=Hello-World"));
    expect(repo.status).toBe(200);
    expect(repo.headers.get("cache-control")).toContain("max-age=600");
    const repoSvg = await repo.text();
    expect(repoSvg).toContain("Hello-World");
    expect(repoSvg).toContain("Stars");
    expect(repoSvg).toContain("3.2k");
    expect(repoSvg).not.toContain("Lifetime since");

    const badge = await badgeGET(req("/api/badge?username=octocat&type=stars&theme=dracula"));
    expect(badge.status).toBe(200);
    expect(badge.headers.get("content-type")).toBe("image/svg+xml; charset=utf-8");
    const badgeSvg = await badge.text();
    expect(badgeSvg).toContain('height="28"');
    expect(badgeSvg).toContain("Stars");
    expect(badgeSvg).toContain("20.6k");
    expect(badgeSvg).toContain("#282a36");

    const unavailable = await badgeGET(req("/api/badge?username=octocat&type=views"));
    expect(unavailable.status).toBe(200);
    expect(unavailable.headers.get("cache-control")).toBe("no-store");
    expect(await unavailable.text()).toContain("not connected");

    const top = await topReposGET(req("/api/top-repos?username=octocat&limit=2"));
    expect(top.status).toBe(200);
    const topSvg = await top.text();
    expect(topSvg).toContain("Most starred repositories");
    expect(topSvg).toContain("Spoon-Knife");
    expect(topSvg).toContain("linguist"); // 4.5k stars ranks above Hello-World's 3.2k
    expect(topSvg).not.toContain("Hello-World"); // excluded by limit=2

    const languages = await languagesGET(req("/api/languages?username=octocat"));
    const langSvg = await languages.text();
    expect(languages.status).toBe(200);
    expect(langSvg).toContain("by repository count");
    expect(langSvg).toContain("TypeScript");

    const compare = await compareGET(
      req("/api/compare?username=octocat&repos=Hello-World,Spoon-Knife"),
    );
    expect(compare.status).toBe(200);
    const compareSvg = await compare.text();
    expect(compareSvg).toContain("Repository comparison");
    expect(compareSvg).toContain("Spoon-Knife");
    expect(compareSvg).toContain("Public stats");

    const stars = await starsGET(req("/api/stars?username=octocat"));
    expect(await stars.text()).toContain("20.6k");
    const impact = await impactGET(req("/api/impact?username=octocat"));
    expect(await impact.text()).toContain("Developer Impact Score");
    const profile = await profileGET(req("/api/profile?username=octocat"));
    expect(await profile.text()).toContain("Developer profile");
  });

  it("validates compare repositories", async () => {
    const one = await compareGET(req("/api/compare?username=octocat&repos=Hello-World"));
    expect(one.status).toBe(400);
    expect(await one.text()).toContain("Invalid card configuration");

    const seven = await compareGET(req("/api/compare?username=octocat&repos=a,b,c,d,e,f,g"));
    expect(seven.status).toBe(400);

    const missing = await compareGET(
      req("/api/compare?username=octocat&repos=Hello-World,no-such-repo"),
    );
    expect(missing.status).toBe(404);
    expect(await missing.text()).toContain("Repository not found");
  });

  it("serves themes and health JSON without secrets", async () => {
    const themes = await themesGET();
    expect(themes.status).toBe(200);
    const themeBody = (await themes.json()) as { themes: Array<{ id: string }> };
    expect(themeBody.themes).toHaveLength(15);
    expect(themes.headers.get("cache-control")).toContain("s-maxage=3600");

    const health = await healthGET();
    expect(health.status).toBe(200);
    const body = (await health.json()) as {
      status: string;
      checks: Record<string, string>;
      environmentValid: boolean;
    };
    expect(body.status).toBe("ok");
    expect(body.checks.database).toBe("not_configured");
    expect(JSON.stringify(body)).not.toContain("postgres://");
    expect(JSON.stringify(body)).not.toMatch(/password|private_key|PRIVATE KEY/i);
  });
});
