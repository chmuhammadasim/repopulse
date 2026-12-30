import { describe, expect, it } from "vitest";
import {
  aggregatePaths,
  aggregateReferrers,
  aggregateSeries,
  averagePerDay,
  bucketSeries,
  buildDemoProfile,
  buildPublicProfile,
  computeGrowth,
  computeImpactScore,
  filterPeriod,
  latestDate,
  milestoneLabel,
  milestoneReached,
  nextMilestone,
  parseSnapshotPayload,
  peakDay,
  rankAnalytics,
  streakDays,
  sumPoints,
} from "@/lib/analytics/aggregate";
import type { DailyPoint } from "@/lib/analytics/types";
import {
  makeAnalytics,
  makeSeries,
  makeSnapshot,
  sampleRepos,
  sampleUser,
  twoRepoAnalytics,
} from "../helpers";

describe("public profile aggregation", () => {
  it("totals public engagement and builds top repos and languages", () => {
    const profile = buildPublicProfile(sampleUser, sampleRepos, new Date("2026-12-30T00:00:00Z"));
    expect(profile.stats.stars).toBe(3200 + 12900 + 4500);
    expect(profile.stats.forks).toBe(2900 + 145000 + 1800);
    expect(profile.stats.topRepos[0]!.name).toBe("Spoon-Knife");
    // Forked repos are excluded from language counts.
    const names = profile.stats.languageCounts.map((item) => item.name);
    expect(names).toContain("TypeScript");
    expect(names).toContain("HTML");
    expect(names).not.toContain("Ruby");
    expect(profile.stats.accountAgeYears).toBeGreaterThan(14);
  });

  it("builds a clearly labeled demo profile from demo snapshots", () => {
    const analytics = makeAnalytics([
      { isDemo: true },
      { repo: "pulse-cli", fullName: "octocat/pulse-cli", stars: 50, forks: 5, isDemo: true },
    ]);
    const profile = buildDemoProfile("repopulse-demo", analytics, new Date("2026-12-30T00:00:00Z"));
    expect(profile.user.login).toBe("repopulse-demo");
    expect(profile.user.name).toBe("RepoPulse Demo");
    expect(profile.user.bio).toContain("Synthetic demo data");
    expect(profile.user.publicRepos).toBe(2);
    expect(profile.stats.stars).toBe(3250);
    expect(profile.stats.forks).toBe(2905);
    expect(profile.stats.topRepos[0]!.name).toBe("Hello-World");
    expect(profile.stats.languageCounts.length).toBeGreaterThan(0);
  });

  it("handles empty repository lists safely", () => {
    const profile = buildPublicProfile(sampleUser, [], new Date("2026-12-30T00:00:00Z"));
    expect(profile.stats.stars).toBe(0);
    expect(profile.stats.topRepos).toEqual([]);
    expect(profile.stats.languageCounts).toEqual([]);
  });
});

describe("daily series math", () => {
  const series = makeSeries(60, "2026-12-30", 40);

  it("filters to trailing calendar windows anchored on the latest point", () => {
    const week = filterPeriod(series, 7);
    expect(week).toHaveLength(7);
    expect(latestDate(week)).toBe("2026-12-30");
    expect(week[0]!.date).toBe("2026-12-24");
    const empty = filterPeriod([], 30);
    expect(empty).toEqual([]);
  });

  it("merges multiple repository series by date", () => {
    const merged = aggregateSeries([
      [{ date: "2026-12-29", views: 10, uniqueViews: 5, clones: 2, uniqueClones: 1 }],
      [
        { date: "2026-12-29", views: 4, uniqueViews: 3, clones: 1, uniqueClones: 1 },
        { date: "2026-12-30", views: 8, uniqueViews: 6, clones: 0, uniqueClones: 0 },
      ],
    ]);
    expect(merged).toHaveLength(2);
    expect(merged[0]).toEqual({
      date: "2026-12-29",
      views: 14,
      uniqueViews: 8,
      clones: 3,
      uniqueClones: 2,
    });
    expect(merged[1]!.date).toBe("2026-12-30");
  });

  it("sums points and computes averages", () => {
    const totals = sumPoints(series);
    expect(totals.days).toBe(60);
    expect(totals.views).toBeGreaterThan(0);
    expect(averagePerDay(series)).toBeCloseTo(totals.views / 60, 5);
    expect(averagePerDay([])).toBe(0);
  });

  it("computes positive, negative, new, flat and partial growth", () => {
    const up: DailyPoint[] = [
      { date: "2026-12-01", views: 10, uniqueViews: 5, clones: 2, uniqueClones: 1 },
      { date: "2026-12-02", views: 10, uniqueViews: 5, clones: 2, uniqueClones: 1 },
      { date: "2026-12-03", views: 20, uniqueViews: 8, clones: 4, uniqueClones: 2 },
      { date: "2026-12-04", views: 20, uniqueViews: 8, clones: 4, uniqueClones: 2 },
    ];
    const growth = computeGrowth(up, 2, "views", "2026-12-04");
    expect(growth.current).toBe(40);
    expect(growth.previous).toBe(20);
    expect(growth.changePercent).toBe(100);
    expect(growth.direction).toBe("up");
    expect(growth.partial).toBe(false);

    const clones = computeGrowth(up, 2, "clones", "2026-12-04");
    expect(clones.current).toBe(8);
    expect(clones.previous).toBe(4);
    expect(clones.direction).toBe("up");

    const down = computeGrowth(
      [
        { date: "2026-12-01", views: 50, uniqueViews: 1, clones: 0, uniqueClones: 0 },
        { date: "2026-12-02", views: 10, uniqueViews: 1, clones: 0, uniqueClones: 0 },
      ],
      1,
      "views",
      "2026-12-02",
    );
    expect(down.changePercent).toBe(-80);
    expect(down.direction).toBe("down");

    const brandNew = computeGrowth(
      [{ date: "2026-12-02", views: 10, uniqueViews: 1, clones: 0, uniqueClones: 0 }],
      1,
      "views",
      "2026-12-02",
    );
    expect(brandNew.previous).toBe(0);
    expect(brandNew.changePercent).toBeNull();
    expect(brandNew.direction).toBe("new");
    // A one-day window is fully covered by the single point, so it is not partial.
    expect(brandNew.partial).toBe(false);
    const partialWindow = computeGrowth(
      [{ date: "2026-12-02", views: 10, uniqueViews: 1, clones: 0, uniqueClones: 0 }],
      7,
      "views",
      "2026-12-02",
    );
    expect(partialWindow.partial).toBe(true);

    const flat = computeGrowth(
      [
        { date: "2026-12-01", views: 0, uniqueViews: 0, clones: 0, uniqueClones: 0 },
        { date: "2026-12-02", views: 0, uniqueViews: 0, clones: 0, uniqueClones: 0 },
      ],
      1,
      "views",
      "2026-12-02",
    );
    expect(flat.direction).toBe("flat");
    expect(flat.changePercent).toBeNull();
  });

  it("counts consecutive view streaks and breaks on gaps or zero days", () => {
    const streak = streakDays([
      { date: "2026-12-25", views: 3, uniqueViews: 1, clones: 0, uniqueClones: 0 },
      { date: "2026-12-26", views: 0, uniqueViews: 0, clones: 0, uniqueClones: 0 },
      { date: "2026-12-27", views: 3, uniqueViews: 1, clones: 0, uniqueClones: 0 },
      { date: "2026-12-28", views: 4, uniqueViews: 1, clones: 0, uniqueClones: 0 },
      { date: "2026-12-30", views: 5, uniqueViews: 1, clones: 0, uniqueClones: 0 },
    ]);
    expect(streak).toBe(1);
    expect(
      streakDays([
        { date: "2026-12-28", views: 4, uniqueViews: 1, clones: 0, uniqueClones: 0 },
        { date: "2026-12-29", views: 5, uniqueViews: 1, clones: 0, uniqueClones: 0 },
        { date: "2026-12-30", views: 6, uniqueViews: 1, clones: 0, uniqueClones: 0 },
      ]),
    ).toBe(3);
    expect(streakDays([])).toBe(0);
  });

  it("buckets long series for bar charts and finds peaks", () => {
    const buckets = bucketSeries(series, 10);
    expect(buckets.length).toBeLessThanOrEqual(10);
    expect(buckets.reduce((sum, bucket) => sum + bucket.views, 0)).toBe(sumPoints(series).views);
    expect(bucketSeries([], 10)).toEqual([]);
    expect(peakDay(series)!.views).toBe(Math.max(...series.map((point) => point.views)));
    expect(peakDay([])).toBeNull();
  });

  it("computes milestones", () => {
    expect(milestoneReached(999)).toBeNull();
    expect(milestoneReached(1000)).toBe(1000);
    expect(milestoneReached(10_500)).toBe(10_000);
    expect(milestoneReached(12_000_000)).toBe(10_000_000);
    expect(nextMilestone(0)).toBe(1000);
    expect(nextMilestone(10_500)).toBe(100_000);
    expect(nextMilestone(20_000_000)).toBeNull();
    expect(milestoneLabel(1000)).toBe("1k");
    expect(milestoneLabel(100_000)).toBe("100k");
    expect(milestoneLabel(1_000_000)).toBe("1M");
  });
});

describe("connected analytics aggregation", () => {
  it("aggregates referrers and paths across repositories without double counting duplicates", () => {
    const analytics = twoRepoAnalytics();
    const referrers = aggregateReferrers(analytics, 10);
    expect(referrers[0]).toEqual({ referrer: "github.com", count: 540, uniques: 400 });
    expect(referrers.map((item) => item.referrer)).toContain("reddit.com");
    const paths = aggregatePaths(analytics, 10);
    expect(paths[0]!.path).toBe("/");
    expect(paths).toHaveLength(4);
  });

  it("ranks repositories by the requested metric", () => {
    const analytics = twoRepoAnalytics();
    expect(rankAnalytics(analytics, "stars")[0]!.item.name).toBe("Spoon-Knife");
    expect(rankAnalytics(analytics, "views")[0]!.item.name).toBe("Hello-World");
  });

  it("computes the documented developer impact score", () => {
    expect(computeImpactScore({ stars: 0, forks: 0, followers: 0, publicRepos: 0 })).toMatchObject({
      score: 0,
      tier: "emerging",
    });
    // raw = 3*100 + 5*20 + 2*50 + 10 = 510 -> 100*510/760 = 67.1 -> 67 (maintainer)
    const mid = computeImpactScore({ stars: 100, forks: 20, followers: 50, publicRepos: 10 });
    expect(mid.raw).toBe(510);
    expect(mid.score).toBe(67);
    expect(mid.tier).toBe("maintainer");
    expect(mid.components.find((component) => component.key === "stars")!.weighted).toBe(300);
    const huge = computeImpactScore({ stars: 1_000_000, forks: 0, followers: 0, publicRepos: 0 });
    expect(huge.score).toBeLessThanOrEqual(100);
    expect(huge.tier).toBe("luminary");
    const negative = computeImpactScore({
      stars: -5,
      forks: Number.NaN,
      followers: 0,
      publicRepos: 0,
    });
    expect(negative.raw).toBe(0);
  });
});

describe("snapshot payload guard", () => {
  it("accepts a valid payload and rejects malformed JSON shapes", () => {
    const snapshot = makeSnapshot();
    expect(parseSnapshotPayload(snapshot)).not.toBeNull();
    expect(parseSnapshotPayload(null)).toBeNull();
    expect(parseSnapshotPayload({ version: 2 })).toBeNull();
    expect(parseSnapshotPayload({ ...snapshot, version: 2 })).toBeNull();
    expect(parseSnapshotPayload({ ...snapshot, daily: [{ date: "bad" }] })).toBeNull();
    expect(parseSnapshotPayload({ ...snapshot, referrers: "nope" })).toBeNull();
    expect(parseSnapshotPayload({ ...snapshot, owner: 123 })).toBeNull();
  });

  it("builds consistent sample analytics fixtures", () => {
    const analytics = makeAnalytics();
    expect(analytics[0]!.snapshot.daily.length).toBe(60);
    expect(analytics[0]!.snapshot.lifetime.views).toBe(
      sumPoints(analytics[0]!.snapshot.daily).views,
    );
  });
});
