import { describe, expect, it } from "vitest";
import { escapeXml } from "@/lib/svg/core";
import { renderBadge, renderUnavailableBadge } from "@/lib/svg/badges";
import { renderInvalidParamsCard, renderNotice, type NoticeKind } from "@/lib/svg/errors";
import {
  renderImpactCard,
  renderLanguagesCard,
  renderProfileCard,
  renderStarsForksCard,
  renderStatsCard,
} from "@/lib/svg/stats";
import {
  renderCompareCard,
  renderPopularContentCard,
  renderReferrersCard,
  renderTopReposCard,
} from "@/lib/svg/lists";
import {
  combinedSeries,
  renderGraphCard,
  renderGrowthCard,
  renderHeatmapCard,
  renderRepoTrafficCard,
  renderTrafficOverviewCard,
  renderWeeklyCard,
} from "@/lib/svg/traffic";
import { aggregatePaths, aggregateReferrers } from "@/lib/analytics/aggregate";
import type { PublicProfile } from "@/lib/analytics/types";
import { THEMES } from "@/lib/themes";
import {
  assertWellFormedSvg,
  makeAnalytics,
  makeSnapshot,
  optionsFor,
  sampleProfile,
  sampleRepos,
  twoRepoAnalytics,
} from "../helpers";

function expectSafeSvg(svg: string) {
  assertWellFormedSvg(svg);
  expect(svg).not.toMatch(/<image\b|href=|xlink:href/i);
  expect(svg).not.toMatch(/javascript:/i);
}

const analytics = makeAnalytics();

describe("XML escaping", () => {
  it("escapes all XML metacharacters", () => {
    expect(escapeXml(`<a href="x" onclick='y'>&</a>`)).toBe(
      "&lt;a href=&quot;x&quot; onclick=&apos;y&apos;&gt;&amp;&lt;/a&gt;",
    );
    expect(escapeXml(null)).toBe("");
    expect(escapeXml(42)).toBe("42");
  });

  it("prevents SVG injection via title, username and badge content", () => {
    const maliciousProfile: PublicProfile = {
      ...sampleProfile,
      user: {
        ...sampleProfile.user,
        login: 'evil"><script>alert(1)</script>',
        name: "<img src=x onerror=alert(1)>",
        bio: "</text><script>alert(2)</script>",
      },
      stats: { ...sampleProfile.stats, topRepos: sampleRepos },
    };
    const o = optionsFor({ title: '<script>alert("title")</script>' });
    const stats = renderStatsCard(maliciousProfile, o, []);
    expectSafeSvg(stats);
    expect(stats).not.toContain("<script>alert");
    expect(stats).not.toContain("<img src=x");
    expect(stats).toContain("&lt;script&gt;");
    expect(stats).toContain("&lt;img");

    const badge = renderBadge({ label: `<b>x</b>`, value: `"'&` }, o);
    expectSafeSvg(badge);
    expect(badge).not.toContain("<b>");
    expect(badge).toContain("&lt;b&gt;");

    const profile = renderProfileCard(maliciousProfile, optionsFor());
    expectSafeSvg(profile);
    expect(profile).not.toContain("<script>alert");
    expect(profile).toContain("&lt;/text&gt;");
  });
});

describe("statistics family renderers", () => {
  it("renders guest stats with real values and no fabricated traffic", () => {
    const svg = renderStatsCard(sampleProfile, optionsFor(), []);
    expectSafeSvg(svg);
    expect(svg).toContain("GitHub Analytics");
    expect(svg).toContain("@octocat");
    expect(svg).toContain("Followers");
    expect(svg).toContain("15.4k");
    expect(svg).toContain("Public repos");
    expect(svg).toContain("Public stats");
    expect(svg).toContain("Powered by RepoPulse");
    expect(svg).not.toContain("Lifetime since");
    expect(svg).not.toContain("Demo data");
    expect(svg).not.toContain(">Views<");
  });

  it("renders connected metrics with honest labels and demo badge", () => {
    const connected = renderStatsCard(
      sampleProfile,
      optionsFor({ show: "views,visitors,clones,stars,forks,followers,repos" }),
      analytics,
    );
    expectSafeSvg(connected);
    expect(connected).toContain("Views");
    expect(connected).toContain("Daily uniques (sum)");
    expect(connected).toContain("Connected");
    expect(connected).toContain("Lifetime since");
    expect(connected).toContain("Clone");
    // Never claims deduplicated lifetime unique visitors.
    expect(connected).not.toMatch(/lifetime unique visitors/i);

    const demo = renderStatsCard(sampleProfile, optionsFor(), makeAnalytics([{ isDemo: true }]));
    expect(demo).toContain("Demo data");
  });

  it("supports compact, detailed and minimal layouts and explicit dimensions", () => {
    const compact = renderStatsCard(sampleProfile, optionsFor({ layout: "compact" }), []);
    expectSafeSvg(compact);
    expect(compact).toContain('width="440"');

    const detailed = renderStatsCard(sampleProfile, optionsFor({ layout: "detailed" }), []);
    expectSafeSvg(detailed);
    expect(detailed).toContain("Developer Impact Score");
    expect(detailed).toContain("Top repositories");
    expect(detailed).toContain("Languages");
    expect(detailed).toContain("/ 100");

    const noRank = renderStatsCard(
      sampleProfile,
      optionsFor({ layout: "detailed", rank: "false" }),
      [],
    );
    expectSafeSvg(noRank);
    expect(noRank).toContain("Account age");

    const minimal = renderStatsCard(sampleProfile, optionsFor({ layout: "minimal" }), []);
    expectSafeSvg(minimal);
    expect(minimal).toContain("Developer profile");
    expect(minimal).toContain("The Octocat");

    const sized = renderStatsCard(sampleProfile, optionsFor({ width: "400", height: "600" }), []);
    expectSafeSvg(sized);
    expect(sized).toContain('width="400"');
    expect(sized).toContain('height="600"');
  });

  it("renders the minimal profile card directly", () => {
    const svg = renderProfileCard(sampleProfile, optionsFor());
    expectSafeSvg(svg);
    expect(svg).toContain("TO");
    expect(svg).toContain("@octocat");
    expect(svg).toContain("Followers");
    expect(svg).toContain("Following");
  });

  it("renders stars & forks, impact and languages cards", () => {
    const stars = renderStarsForksCard(sampleProfile, optionsFor());
    expectSafeSvg(stars);
    expect(stars).toContain("Stars &amp; Forks");
    expect(stars).toContain("20.6k");

    const impact = renderImpactCard(sampleProfile, optionsFor());
    expectSafeSvg(impact);
    expect(impact).toContain("Developer Impact Score");
    expect(impact).toContain("/ 100");
    expect(impact).toContain("→");
    expect(impact).toContain("raw");

    const bytes = renderLanguagesCard(
      {
        source: "bytes",
        items: [
          { name: "TypeScript", value: 5000, percent: 62.5, color: "#3178c6" },
          { name: "CSS", value: 3000, percent: 37.5, color: "#663399" },
        ],
      },
      optionsFor(),
      "octocat",
    );
    expectSafeSvg(bytes);
    expect(bytes).toContain("TypeScript");
    expect(bytes).toContain("by code bytes");
    expect(bytes).toContain("62.5%");

    const repos = renderLanguagesCard(
      { source: "repositories", items: [] },
      optionsFor(),
      "octocat",
    );
    expectSafeSvg(repos);
    expect(repos).toContain("by repository count");
    expect(repos).toContain("No language data");
  });

  it("renders every built-in theme with valid, distinct colors", () => {
    for (const theme of THEMES) {
      const svg = renderStatsCard(sampleProfile, optionsFor({ theme: theme.id }), []);
      expectSafeSvg(svg);
      expect(svg).toContain(`fill="${theme.background}"`);
      expect(svg).toContain(`fill="${theme.title}"`);
    }
  });

  it("applies custom colors and radius/border/icon/animation settings", () => {
    const svg = renderStatsCard(
      sampleProfile,
      optionsFor({
        bg_color: "010203",
        title_color: "ff00aa",
        text_color: "eeeeee",
        border_color: "123456",
        border_radius: "20",
        hide_border: "true",
        icon: "false",
        animation: "true",
        format: "full",
        locale: "de",
      }),
      [],
    );
    expectSafeSvg(svg);
    expect(svg).toContain('fill="#010203"');
    expect(svg).toContain('fill="#ff00aa"');
    expect(svg).toContain('fill="#eeeeee"');
    expect(svg).toContain('rx="20"');
    expect(svg).toContain("<style>");
    expect(svg).toContain("prefers-reduced-motion");
    expect(svg).toContain("15.432");
    expect(svg).toContain("GitHub-Analysen");
    expect(svg).not.toContain("url(#rpBrand)");
  });
});

describe("traffic family renderers", () => {
  it("renders the traffic overview with lifetime and daily labels", () => {
    const svg = renderTrafficOverviewCard(analytics, optionsFor());
    expectSafeSvg(svg);
    expect(svg).toContain("Repository Traffic");
    expect(svg).toContain("Daily uniques (sum)");
    expect(svg).toContain("Since ");
    expect(svg).toContain("Daily uniques summed, not deduplicated.");
    expect(svg).toContain("clone uniques (sum)");
    expect(svg).toContain("days collected");
    expect(svg).not.toContain("Demo data");
  });

  it("renders repository cards for connected, public and multi-repo cases", () => {
    const connected = renderRepoTrafficCard(
      { ownerLogin: "octocat", analytics, publicRepo: sampleRepos[0] },
      optionsFor(),
    );
    expectSafeSvg(connected);
    expect(connected).toContain("Hello-World");
    expect(connected).toContain("Views");
    expect(connected).toContain("Daily uniques (sum)");
    expect(connected).toContain("Connected");

    const publicOnly = renderRepoTrafficCard(
      { ownerLogin: "octocat", publicRepo: sampleRepos[0], analytics: [] },
      optionsFor(),
    );
    expectSafeSvg(publicOnly);
    expect(publicOnly).toContain("Stars");
    expect(publicOnly).toContain("3.2k");
    expect(publicOnly).toContain("Public stats");
    expect(publicOnly).not.toContain("Lifetime since");
    expect(publicOnly).toContain("Owner? Connect GitHub");

    const demo = renderRepoTrafficCard(
      { ownerLogin: "octocat", analytics: makeAnalytics([{ isDemo: true }]) },
      optionsFor(),
    );
    expect(demo).toContain("Demo data");
    expect(demo).not.toContain("Demo data · Demo data");
  });

  it("renders line and bar graphs across periods", () => {
    for (const chart of ["line", "bar"]) {
      for (const period of ["7", "30", "90"]) {
        const svg = renderGraphCard(analytics, optionsFor({ chart, period }));
        expectSafeSvg(svg);
        expect(svg).toContain("Views");
        expect(svg).toContain("Clones");
        expect(svg).toContain(`Last ${period} days`);
        if (chart === "bar") expect(svg).toContain("<title>");
        else expect(svg).toContain("<path");
      }
    }
    const emptyPeriod = renderGraphCard(
      makeAnalytics([{ daily: makeSnapshot({ daily: [] }).daily }]),
      optionsFor(),
    );
    expectSafeSvg(emptyPeriod);
    expect(emptyPeriod).toContain("No traffic collected yet");
  });

  it("renders growth, weekly recap and heatmaps", () => {
    const growth = renderGrowthCard(analytics, optionsFor({ period: "30" }));
    expectSafeSvg(growth);
    expect(growth).toContain("Traffic growth");
    expect(growth).toContain("Views");
    expect(growth).toContain("Clones");
    expect(growth).toContain("vs previous period");

    // Only 10 days of data with a 30-day period -> partial history note.
    const partial = renderGrowthCard(
      makeAnalytics([{ daily: makeSnapshot({ daily: makeSnapshot().daily.slice(-10) }).daily }]),
      optionsFor({ period: "30" }),
    );
    expectSafeSvg(partial);
    expect(partial).toContain("partial history");

    const weekly = renderWeeklyCard(analytics, optionsFor());
    expectSafeSvg(weekly);
    expect(weekly).toContain("Weekly recap");
    expect(weekly).toContain("Last 7 days");
    expect(weekly).toContain("Daily uniques (sum)");

    const calendar = renderHeatmapCard(
      makeAnalytics([{}]),
      optionsFor({ mode: "auto", period: "30" }),
    );
    expectSafeSvg(calendar);
    expect(calendar).toContain("Repository heatmap");
    expect(calendar).toContain("View streak");
    expect(calendar).toContain("<title>");

    const grid = renderHeatmapCard(twoRepoAnalytics(), optionsFor({ mode: "auto", period: "30" }));
    expectSafeSvg(grid);
    expect(grid).toContain("Hello-World");
    expect(grid).toContain("Spoon-Knife");
    expect(grid).toContain("older");
  });
});

describe("list family renderers", () => {
  it("ranks top repositories honestly for guest and connected metrics", () => {
    const guest = renderTopReposCard(
      { owner: "octocat", publicRepos: sampleRepos, connected: [] },
      optionsFor(),
    );
    expectSafeSvg(guest);
    expect(guest).toContain("Most starred repositories");
    expect(guest).toContain("Spoon-Knife");
    expect(guest).not.toContain("Most visited");

    const connected = renderTopReposCard(
      { owner: "octocat", connected: twoRepoAnalytics() },
      optionsFor(),
    );
    expectSafeSvg(connected);
    expect(connected).toContain("Most visited repositories");

    const connectedStars = renderTopReposCard(
      { owner: "octocat", connected: analytics, publicRepos: [] },
      optionsFor({ metric: "stars" }),
    );
    expectSafeSvg(connectedStars);
    expect(connectedStars).toContain("Most starred repositories");

    const noTraffic = renderTopReposCard(
      { owner: "octocat", connected: [] },
      optionsFor({ metric: "views" }),
    );
    expectSafeSvg(noTraffic);
    expect(noTraffic).toContain("No public analytics enabled yet");
    expect(noTraffic).toContain("GitHub App");
  });

  it("renders referrers, popular content and empty states", () => {
    const repos = twoRepoAnalytics();
    const referrers = renderReferrersCard(
      aggregateReferrers(repos, 10),
      optionsFor(),
      "octocat",
      false,
    );
    expectSafeSvg(referrers);
    expect(referrers).toContain("Traffic sources");
    expect(referrers).toContain("Latest 14-day window");
    expect(referrers).toContain("github.com");
    expect(referrers).toContain("540");

    const paths = renderPopularContentCard(
      aggregatePaths(repos, 10),
      optionsFor(),
      "octocat",
      true,
    );
    expectSafeSvg(paths);
    expect(paths).toContain("Popular content");
    expect(paths).toContain("Demo data");
    expect(paths).toContain("README");

    const emptyRef = renderReferrersCard([], optionsFor(), "octocat");
    expectSafeSvg(emptyRef);
    expect(emptyRef).toContain("No referring sites");
    const emptyPaths = renderPopularContentCard([], optionsFor(), "octocat");
    expectSafeSvg(emptyPaths);
    expect(emptyPaths).toContain("No popular content");
  });

  it("renders repository comparisons with limits respected", () => {
    const svg = renderCompareCard(
      {
        owner: "octocat",
        metric: "views",
        connectedData: true,
        rows: twoRepoAnalytics().map((item) => ({
          name: item.name,
          fullName: item.fullName,
          value: item.snapshot.lifetime.views,
        })),
      },
      optionsFor({ limit: "1" }),
    );
    expectSafeSvg(svg);
    expect(svg).toContain("Repository comparison");
    expect(svg).toContain("Hello-World");
    expect(svg).toContain("Spoon-Knife");
    expect(svg).toContain("Connected");
  });
});

describe("badges", () => {
  it("renders flat, flat-square and custom badges safely", () => {
    const flat = renderBadge({ label: "views", value: "12.4k" }, optionsFor());
    expectSafeSvg(flat);
    expect(flat).toContain('height="28"');
    expect(flat).toContain("views");
    expect(flat).toContain("12.4k");
    expect(flat).toContain('aria-label="views: 12.4k"');

    const square = renderBadge(
      { label: "stars", value: "1M", tone: "positive" },
      optionsFor({ style: "flat-square", hide_border: "true" }),
    );
    expectSafeSvg(square);
    expect(square).toContain('rx="0"');

    const negative = renderBadge(
      { label: "growth", value: "-12%", tone: "negative" },
      optionsFor(),
    );
    expectSafeSvg(negative);

    const unavailable = renderUnavailableBadge("Daily uniques (sum)", optionsFor());
    expectSafeSvg(unavailable);
    expect(unavailable).toContain("not connected");

    // Badges ignore explicit card width to stay intrinsically sized.
    const sized = renderBadge({ label: "views", value: "9" }, optionsFor({ width: "600" }));
    expect(sized).toContain('height="28"');
    expect(sized).not.toContain('width="600"');
  });
});

describe("notice and error cards", () => {
  const kinds: NoticeKind[] = [
    "invalid",
    "userNotFound",
    "repoNotFound",
    "unavailable",
    "rateLimit",
    "generic",
    "noTraffic",
    "noPublicData",
    "noData",
    "privateRepo",
  ];

  it("renders every notice kind as a valid, safe SVG", () => {
    for (const kind of kinds) {
      const svg = renderNotice(optionsFor(), kind);
      expectSafeSvg(svg);
      expect(svg).toContain("Powered by RepoPulse");
    }
  });

  it("localizes invalid configuration cards and escapes custom messages", () => {
    const invalid = renderInvalidParamsCard("dracula", "de", 'Invalid value for "theme": <bad>.');
    expectSafeSvg(invalid);
    expect(invalid).toContain("Ungültige Konfiguration");
    expect(invalid).toContain("&lt;bad&gt;");
    expect(invalid).not.toContain("<bad>");

    // Unknown raw themes fall back safely instead of being injected into markup.
    const fallback = renderInvalidParamsCard('"><script>', "xx", "Bad params");
    expectSafeSvg(fallback);
    expect(fallback).toContain("#0d1117");
  });

  it("explains that traffic is not connected without fabricating data", () => {
    const svg = renderNotice(optionsFor(), "noTraffic");
    expectSafeSvg(svg);
    expect(svg).toContain("Traffic analytics not connected");
    expect(svg).toContain("This card shows real repository traffic once the owner");
    expect(svg).toContain("connects the GitHub App and enables public analytics");
    expect(svg).toContain("Connect GitHub and opt in from your dashboard.");
    expect(svg).not.toMatch(/\d+(\.\d+)?k?\s+views/i);
  });
});

describe("connected series helper", () => {
  it("merges daily points across repositories", () => {
    const series = combinedSeries(twoRepoAnalytics());
    expect(series.length).toBeGreaterThanOrEqual(60);
    expect(series[series.length - 1]!.date).toBe("2026-12-30");
  });
});
