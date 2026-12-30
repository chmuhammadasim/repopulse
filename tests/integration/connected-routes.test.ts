import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { clearMemoryCache } from "@/lib/cache";
import { resetMemoryRateLimits } from "@/lib/security/rate-limit";
import { makeAnalytics, twoRepoAnalytics } from "../helpers";

const mocks = vi.hoisted(() => ({
  getPublicAnalytics: vi.fn(),
}));

vi.mock("@/lib/analytics/snapshot", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/analytics/snapshot")>();
  return { ...actual, getPublicAnalytics: mocks.getPublicAnalytics };
});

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

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const ghUser = {
  login: "octocat",
  id: 583231,
  avatar_url: "",
  html_url: "https://github.com/octocat",
  name: "The Octocat",
  company: null,
  blog: null,
  location: null,
  bio: null,
  public_repos: 8,
  public_gists: 0,
  followers: 15432,
  following: 9,
  created_at: "2011-01-25T18:44:36Z",
  updated_at: "2026-12-01T00:00:00Z",
};

const ghRepo = {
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
};

function req(path: string): NextRequest {
  return new NextRequest(`http://localhost:3000${path}`);
}

beforeEach(() => {
  clearMemoryCache();
  resetMemoryRateLimits();
  mocks.getPublicAnalytics.mockReset();
  delete process.env.DATABASE_URL;
  delete process.env.GITHUB_TOKEN;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const raw =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const url = new URL(raw);
      if (url.pathname === "/users/octocat") return json(ghUser);
      if (url.pathname === "/users/octocat/repos") return json([ghRepo]);
      if (url.pathname === "/repos/octocat/Hello-World") return json(ghRepo);
      return json({ message: "Not Found" }, 404);
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("connected SVG endpoints", () => {
  it("renders /api/traffic from sanitized snapshots with connected cache headers", async () => {
    mocks.getPublicAnalytics.mockResolvedValue(makeAnalytics());
    const response = await trafficGET(req("/api/traffic?username=octocat"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("max-age=900");
    expect(response.headers.get("cache-control")).toContain("s-maxage=3600");
    const svg = await response.text();
    expect(svg).toContain("Repository Traffic");
    expect(svg).toContain("Daily uniques (sum)");
    expect(svg).toContain("Since ");
    expect(svg).toContain("Daily uniques summed, not deduplicated.");
    expect(svg).toContain("Connected");
    expect(svg).not.toContain("Demo data");
    expect(svg).not.toContain("Traffic analytics not connected");
    expect(mocks.getPublicAnalytics).toHaveBeenCalledWith("octocat", undefined);
  });

  it("labels demo snapshots visibly and never labels them as real connected data", async () => {
    mocks.getPublicAnalytics.mockResolvedValue(makeAnalytics([{ isDemo: true }]));
    const response = await trafficGET(req("/api/traffic?username=octocat"));
    const svg = await response.text();
    expect(svg).toContain("Demo data");
    expect(svg).not.toContain("Traffic analytics not connected");
    const badge = await badgeGET(req("/api/badge?username=octocat&type=views"));
    const badgeSvg = await badge.text();
    expect(badgeSvg).toContain("Demo data");
    expect(badgeSvg).not.toContain("not connected");
  });

  it("returns a neutral notice when no opted-in snapshot exists", async () => {
    mocks.getPublicAnalytics.mockResolvedValue([]);
    const traffic = await trafficGET(req("/api/traffic?username=octocat&repo=Some-Private-Repo"));
    expect(traffic.status).toBe(200);
    expect(traffic.headers.get("cache-control")).toBe("no-store");
    const svg = await traffic.text();
    expect(svg).toContain("Traffic analytics not connected");
    expect(svg).not.toContain("Some-Private-Repo");
    expect(mocks.getPublicAnalytics).toHaveBeenCalledWith("octocat", "Some-Private-Repo");

    // Repo route falls back to GitHub; private/missing repos return a generic 404.
    const repo = await repoGET(req("/api/repo?username=octocat&repo=Some-Private-Repo"));
    expect(repo.status).toBe(404);
    expect(await repo.text()).toContain("Repository not found");
  });

  it("adds connected traffic metrics to /api/stats when snapshots exist", async () => {
    mocks.getPublicAnalytics.mockResolvedValue(makeAnalytics());
    const connected = await statsGET(
      req("/api/stats?username=octocat&show=views,visitors,clones,stars,forks,followers,repos"),
    );
    expect(connected.status).toBe(200);
    expect(connected.headers.get("cache-control")).toContain("max-age=900");
    const svg = await connected.text();
    expect(svg).toContain("Connected");
    expect(svg).toContain("Views");
    expect(svg).toContain("Lifetime since");
    expect(svg).toContain("Daily uniques (sum)");
    expect(svg).toContain("15.4k");
    expect(mocks.getPublicAnalytics).toHaveBeenCalledWith("octocat");

    // Minimal profile cards never query connected analytics.
    mocks.getPublicAnalytics.mockClear();
    const minimal = await statsGET(req("/api/stats?username=octocat&layout=minimal"));
    const minimalSvg = await minimal.text();
    expect(minimalSvg).toContain("Developer profile");
    expect(minimalSvg).not.toContain("Lifetime since");
    expect(mocks.getPublicAnalytics).not.toHaveBeenCalled();
  });

  it("renders repository traffic cards for connected repositories", async () => {
    mocks.getPublicAnalytics.mockResolvedValue(makeAnalytics());
    const response = await repoGET(req("/api/repo?username=octocat&repo=Hello-World"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("max-age=900");
    const svg = await response.text();
    expect(svg).toContain("Hello-World");
    expect(svg).toContain("Connected");
    expect(svg).toContain("Daily uniques (sum)");
    expect(mocks.getPublicAnalytics).toHaveBeenCalledWith("octocat", "Hello-World");
  });

  it("renders graph line and bar charts", async () => {
    mocks.getPublicAnalytics.mockResolvedValue(makeAnalytics());
    for (const path of [
      "/api/graph?username=octocat&period=30",
      "/api/graph?username=octocat&chart=bar&period=7",
      "/api/graph?username=octocat&repo=Hello-World&period=90",
    ]) {
      const response = await graphGET(req(path));
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toContain("max-age=900");
      const svg = await response.text();
      expect(svg.startsWith("<svg")).toBe(true);
      expect(svg).toContain("Views");
      expect(svg).toContain("Clones");
    }
  });

  it("renders growth, weekly recap and heatmap cards from snapshots", async () => {
    mocks.getPublicAnalytics.mockResolvedValue(makeAnalytics());
    const growth = await growthGET(req("/api/growth?username=octocat&period=30"));
    expect(growth.status).toBe(200);
    expect(await growth.text()).toContain("Traffic growth");

    const weekly = await weeklyGET(req("/api/weekly?username=octocat"));
    expect(weekly.status).toBe(200);
    const weeklySvg = await weekly.text();
    expect(weeklySvg).toContain("Weekly recap");
    expect(weeklySvg).toContain("Last 7 days");

    const calendar = await heatmapGET(req("/api/heatmap?username=octocat&period=30"));
    expect(calendar.status).toBe(200);
    expect(await calendar.text()).toContain("Repository heatmap");

    mocks.getPublicAnalytics.mockResolvedValue(twoRepoAnalytics());
    const grid = await heatmapGET(req("/api/heatmap?username=octocat&period=30"));
    expect(grid.status).toBe(200);
    const gridSvg = await grid.text();
    expect(gridSvg).toContain("Spoon-Knife");
    expect(gridSvg).toContain("Hello-World");
  });

  it("renders referrers and popular content from the latest snapshots", async () => {
    mocks.getPublicAnalytics.mockResolvedValue(twoRepoAnalytics());
    const referrers = await referrersGET(req("/api/referrers?username=octocat"));
    expect(referrers.status).toBe(200);
    expect(referrers.headers.get("cache-control")).toContain("max-age=900");
    const refSvg = await referrers.text();
    expect(refSvg).toContain("Traffic sources");
    expect(refSvg).toContain("Latest 14-day window");
    expect(refSvg).toContain("github.com");
    expect(refSvg).toContain("540");

    const popular = await popularGET(req("/api/popular?username=octocat"));
    expect(popular.status).toBe(200);
    const popSvg = await popular.text();
    expect(popSvg).toContain("Popular content");
    expect(popSvg).toContain("README");
    expect(popSvg).not.toContain("Demo data");
  });

  it("renders connected badges including growth and milestones", async () => {
    mocks.getPublicAnalytics.mockResolvedValue(makeAnalytics());
    const views = await badgeGET(req("/api/badge?username=octocat&type=views&theme=matrix"));
    expect(views.status).toBe(200);
    const viewsSvg = await views.text();
    expect(viewsSvg).toContain("Views");
    expect(viewsSvg).toMatch(/6\.\dk/);
    expect(viewsSvg).toContain("#000000");

    const visitors = await badgeGET(req("/api/badge?username=octocat&type=visitors"));
    expect(await visitors.text()).toContain("Daily uniques (sum)");

    const milestone = await badgeGET(req("/api/badge?username=octocat&type=milestone"));
    const milestoneSvg = await milestone.text();
    expect(milestoneSvg).toContain("Views Milestone");
    expect(milestoneSvg).toContain("1k+");

    const growth = await badgeGET(req("/api/badge?username=octocat&type=growth&period=30"));
    expect(growth.status).toBe(200);
    expect(await growth.text()).toContain("%");

    const custom = await badgeGET(req("/api/badge?username=octocat&type=clones&label=downloads"));
    expect(await custom.text()).toContain("downloads");
  });

  it("ranks top repositories by connected views and clones", async () => {
    mocks.getPublicAnalytics.mockResolvedValue(twoRepoAnalytics());
    const byViews = await topReposGET(req("/api/top-repos?username=octocat"));
    expect(byViews.status).toBe(200);
    const viewSvg = await byViews.text();
    expect(viewSvg).toContain("Most visited repositories");
    expect(viewSvg).toContain("Hello-World");
    expect(viewSvg).toContain("Spoon-Knife");

    const byClones = await topReposGET(req("/api/top-repos?username=octocat&metric=clones"));
    expect(await byClones.text()).toContain("Most cloned repositories");

    // Public metric still uses GitHub public data even when snapshots exist.
    const byStars = await topReposGET(req("/api/top-repos?username=octocat&metric=stars"));
    const starSvg = await byStars.text();
    expect(starSvg).toContain("Most starred repositories");
    expect(starSvg).toContain("Public GitHub data");
  });

  it("compares connected traffic when every repository is opted in", async () => {
    mocks.getPublicAnalytics.mockResolvedValue(twoRepoAnalytics());
    const response = await compareGET(
      req("/api/compare?username=octocat&repos=Hello-World,Spoon-Knife&metric=views"),
    );
    expect(response.status).toBe(200);
    const svg = await response.text();
    expect(svg).toContain("Repository comparison");
    expect(svg).toContain("Connected");
    expect(svg).toContain("Hello-World");
    expect(svg).toContain("Spoon-Knife");

    const missing = await compareGET(
      req("/api/compare?username=octocat&repos=Hello-World,Not-Connected&metric=views"),
    );
    expect(missing.status).toBe(200);
    expect(missing.headers.get("cache-control")).toBe("no-store");
    expect(await missing.text()).toContain(
      "Traffic comparison requires connected public analytics",
    );
  });
});
