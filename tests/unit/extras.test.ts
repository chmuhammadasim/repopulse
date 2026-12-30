import { describe, expect, it } from "vitest";
import {
  buildHiddenGems,
  buildMostCloned,
  buildStreakFromAnalytics,
  buildTrending,
  buildYearReview,
  computeDiscoveryScore,
  computeLongestStreak,
  discoveryTier,
} from "@/lib/analytics/extras";
import { LOCALES } from "@/lib/format";
import { renderStatsCard } from "@/lib/svg/stats";
import {
  discoveryCardForProfile,
  renderDiscoveryCard,
  renderHiddenGemsCard,
  renderMostClonedCard,
  renderPortfolioCard,
  renderQrCard,
  renderStreakCard,
  renderTrendingCard,
  renderYearReviewCard,
} from "@/lib/svg/extras";
import {
  assertWellFormedSvg,
  makeAnalytics,
  makeSeries,
  optionsFor,
  sampleProfile,
  twoRepoAnalytics,
} from "../helpers";

describe("extra analytics", () => {
  it("ranks trending repositories by recent views with 14-day sparks", () => {
    const analytics = twoRepoAnalytics();
    const trending = buildTrending(sampleProfile, analytics, 5);
    expect(trending.length).toBeGreaterThan(0);
    expect(trending[0]?.recentViews).toBeGreaterThanOrEqual(trending[1]?.recentViews ?? 0);
    expect(trending.every((item) => item.spark.length === 14)).toBe(true);
  });

  it("falls back to public repository momentum when no traffic exists", () => {
    const trending = buildTrending(sampleProfile, [], 3);
    expect(trending.length).toBeGreaterThan(0);
    expect(trending.every((item) => item.source === "public")).toBe(true);
    expect(trending.map((item) => item.fullName)).toContain("octocat/Spoon-Knife");
  });

  it("computes a transparent bounded discovery score and tiers", () => {
    const repo = sampleProfile.repos[0]!;
    const score = computeDiscoveryScore(repo, new Date("2026-12-30T00:00:00.000Z"));
    expect(score.score).toBeGreaterThanOrEqual(0);
    expect(score.score).toBeLessThanOrEqual(100);
    expect(score.signals.reduce((sum, signal) => sum + signal.max, 0)).toBe(100);
    expect(score.signals.map((signal) => signal.key)).toContain("description");
    expect(discoveryTier(85)).toBe("excellent");
    expect(discoveryTier(10)).toBe("low");
    const archived = computeDiscoveryScore(
      { ...repo, isArchived: true },
      new Date("2026-12-30T00:00:00.000Z"),
    );
    expect(archived.signals.find((signal) => signal.key === "recency")?.points).toBe(0);
  });

  it("builds year reviews and clone/gem summaries from snapshots", () => {
    const analytics = twoRepoAnalytics();
    const review = buildYearReview(analytics, 2026);
    expect(review.months).toHaveLength(12);
    expect(review.totals.views).toBeGreaterThan(0);
    expect(review.bestMonth).not.toBeNull();
    expect(review.topRepo?.fullName).toBeTruthy();

    const cloned = buildMostCloned(analytics, 5);
    expect(cloned.repos).toHaveLength(2);
    expect(cloned.totalClones).toBe(
      analytics.reduce((sum, item) => sum + item.snapshot.lifetime.clones, 0),
    );
    const gems = buildHiddenGems(analytics, { maxStars: 100, limit: 5 });
    expect(gems.every((item) => item.stars <= 100)).toBe(true);
  });

  it("calculates streaks over sparse daily series", () => {
    const sparse = [
      ...makeSeries(3, "2026-12-27"),
      { date: "2026-12-30", views: 5, uniqueViews: 4, clones: 1, uniqueClones: 1 },
    ];
    expect(computeLongestStreak(sparse)).toBe(3);
    const analytics = makeAnalytics([{ daily: sparse }]);
    const summary = buildStreakFromAnalytics(analytics);
    expect(summary.longest).toBe(3);
    expect(summary.current).toBe(1);
    expect(summary.strip).toHaveLength(14);
  });
});

describe("extra SVG renderers", () => {
  it("renders all eight new cards across all locales as well-formed SVG", () => {
    const analytics = twoRepoAnalytics();
    const input = discoveryCardForProfile(sampleProfile);
    expect(input).not.toBeNull();
    for (const locale of LOCALES) {
      const o = optionsFor({ locale });
      const cards = [
        renderTrendingCard(sampleProfile, analytics, o),
        renderMostClonedCard(analytics, "octocat", o),
        renderHiddenGemsCard(analytics, "octocat", o),
        renderYearReviewCard(analytics, "octocat", 2026, o),
        renderStreakCard(analytics, "octocat", "octocat", o),
        renderDiscoveryCard(input!, o),
        renderQrCard("https://github.com/chmuhammadasim/repopulse", o),
        renderPortfolioCard(sampleProfile, analytics, o),
      ];
      for (const svg of cards) assertWellFormedSvg(svg);
    }
  });

  it("mirrors layout for Arabic while keeping QR content unmirrored", () => {
    const rtl = optionsFor({ locale: "ar" });
    const ltr = optionsFor({ locale: "en" });
    const arabicStats = renderStatsCard(sampleProfile, rtl, []);
    expect(arabicStats).toContain("scale(-1 1)");
    assertWellFormedSvg(arabicStats);

    const qr = renderQrCard("https://github.com/octocat", rtl);
    expect(qr).not.toContain("rp-keep");
    expect(qr).toContain("translate(480 0) scale(-1 1)");
    assertWellFormedSvg(qr);
    const plain = renderQrCard("https://github.com/octocat", ltr);
    expect(plain).not.toContain("rp-keep");
    expect(plain).not.toContain("scale(-1 1)");
  });

  it("escapes hostile metadata and handles empty analytics honestly", () => {
    const o = optionsFor({ locale: "en" });
    const hostile = {
      ...sampleProfile,
      user: { ...sampleProfile.user, login: '<script>"x"</script>' },
      repos: [
        {
          ...sampleProfile.repos[0]!,
          name: "<img onerror=alert(1)>",
          fullName: 'octocat/<img onerror="x">',
          description: "a < b & c > d",
        },
      ],
    };
    const portfolio = renderPortfolioCard(hostile, [], o);
    assertWellFormedSvg(portfolio);
    expect(portfolio).not.toContain("<img onerror");
    expect(portfolio).not.toContain("<script>");

    for (const svg of [
      renderTrendingCard(sampleProfile, [], o),
      renderMostClonedCard([], "octocat", o),
      renderHiddenGemsCard([], "octocat", o),
      renderYearReviewCard([], "octocat", 2026, o),
      renderStreakCard([], "octocat", "octocat", o),
      renderPortfolioCard(sampleProfile, [], o),
    ]) {
      assertWellFormedSvg(svg);
      expect(svg).not.toContain("NaN");
    }
    expect(discoveryCardForProfile({ ...sampleProfile, repos: [] })).toBeNull();
  });

  it("accepts validated year and URL parameters", () => {
    const o = optionsFor({
      year: "2025",
      url: "https://example.com/profile?x=1&y=2",
    });
    expect(o.year).toBe(2025);
    expect(o.url).toBe("https://example.com/profile?x=1&y=2");
    const svg = renderQrCard(o.url!, o);
    assertWellFormedSvg(svg);
  });
});
