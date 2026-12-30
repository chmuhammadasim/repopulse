import { addDays, isoDate } from "@/lib/format";
import {
  aggregateSeries,
  sortSeries,
  streakDays,
  sumPoints,
  filterPeriod,
} from "@/lib/analytics/aggregate";
import type {
  DailyPoint,
  PublicProfile,
  PublicRepoSummary,
  RepoAnalytics,
} from "@/lib/analytics/types";

function parseIsoDate(value: string): Date {
  return new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
}

// ---------------------------------------------------------------------------
// Trending
// ---------------------------------------------------------------------------

export interface TrendingItem {
  fullName: string;
  name: string;
  source: "traffic" | "public";
  recentViews: number;
  stars: number;
  metricValue: number;
  growthPercent: number | null;
  spark: number[];
}

function lastWindow(points: DailyPoint[], days: number, offset = 0): DailyPoint[] {
  const deduped = new Map<string, DailyPoint>();
  for (const point of points) deduped.set(point.date, point);
  const sorted = sortSeries(Array.from(deduped.values()));
  if (sorted.length === 0) return [];
  const latest = parseIsoDate(sorted[sorted.length - 1]!.date);
  const end = isoDate(addDays(latest, -offset));
  const start = isoDate(addDays(latest, -(offset + days - 1)));
  return sorted.filter((point) => point.date >= start && point.date <= end);
}

function sparkFor(points: DailyPoint[], days = 14): number[] {
  const window = lastWindow(points, days);
  const values = window.map((point) => point.views);
  if (values.length >= days) return values.slice(-days);
  const padded = new Array<number>(days - values.length).fill(0);
  return [...padded, ...values];
}

/**
 * Rank repositories by recent traffic momentum when connected analytics exist,
 * otherwise by a public engagement + recency score (stars, forks, fresh pushes).
 */
export function buildTrending(
  profile: PublicProfile,
  analytics: RepoAnalytics[],
  limit = 5,
): TrendingItem[] {
  const bySnapshot = new Map(profile.repos.map((repo) => [repo.fullName.toLowerCase(), repo]));
  const trafficItems = analytics
    .map((item) => {
      const recent = lastWindow(item.snapshot.daily, 14);
      const previous = lastWindow(item.snapshot.daily, 14, 14);
      const recentViews = recent.reduce((sum, point) => sum + point.views, 0);
      const previousViews = previous.reduce((sum, point) => sum + point.views, 0);
      const growthPercent =
        previousViews > 0
          ? Math.round(((recentViews - previousViews) / previousViews) * 1000) / 10
          : null;
      const publicRepo = bySnapshot.get(item.fullName.toLowerCase());
      return {
        fullName: item.fullName,
        name: item.name,
        source: "traffic" as const,
        recentViews,
        stars: publicRepo?.stars ?? item.snapshot.stars,
        metricValue: recentViews,
        growthPercent,
        spark: sparkFor(item.snapshot.daily),
        lastDate: item.snapshot.lifetime.lastDate ?? "",
      };
    })
    .filter((item) => item.recentViews > 0)
    .sort(
      (a, b) => b.recentViews - a.recentViews || b.stars - a.stars || a.name.localeCompare(b.name),
    );
  if (trafficItems.length > 0) {
    return trafficItems.slice(0, limit).map(({ lastDate: _lastDate, ...item }) => item);
  }

  const now = Date.now();
  return profile.repos
    .filter((repo) => !repo.isFork && !repo.isArchived)
    .map((repo) => {
      const pushed = repo.pushedAt ? new Date(repo.pushedAt).getTime() : 0;
      const ageDays = pushed > 0 ? (now - pushed) / 86_400_000 : Number.POSITIVE_INFINITY;
      const recencyBonus = ageDays <= 30 ? 25 : ageDays <= 90 ? 15 : ageDays <= 365 ? 5 : 0;
      const metricValue = repo.stars;
      return {
        fullName: repo.fullName,
        name: repo.name,
        source: "public" as const,
        recentViews: 0,
        stars: repo.stars,
        metricValue,
        growthPercent: null,
        spark: [] as number[],
        score: repo.stars * 2 + repo.forks * 3 + recencyBonus,
      };
    })
    .sort((a, b) => b.score - a.score || b.stars - a.stars || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ score: _score, ...item }) => item);
}

// ---------------------------------------------------------------------------
// Discovery score
// ---------------------------------------------------------------------------

export type DiscoveryTier = "excellent" | "good" | "fair" | "low";

export interface DiscoveryInput {
  description: string | null;
  homepage?: string | null;
  language: string | null;
  stars: number;
  forks: number;
  openIssues: number;
  pushedAt: string | null;
  isArchived?: boolean;
  isFork?: boolean;
}

export interface DiscoverySignal {
  key: "description" | "homepage" | "stars" | "forks" | "language" | "recency" | "issues";
  points: number;
  max: number;
  detail: string;
}

export interface DiscoveryScore {
  score: number;
  tier: DiscoveryTier;
  signals: DiscoverySignal[];
}

export function discoveryTier(score: number): DiscoveryTier {
  if (score >= 80) return "excellent";
  if (score >= 60) return "good";
  if (score >= 40) return "fair";
  return "low";
}

/**
 * Transparent 0–100 discoverability score for a public repository based only
 * on public GitHub metadata: description, homepage, traction, language,
 * freshness and open-issue balance.
 */
export function computeDiscoveryScore(
  input: DiscoveryInput,
  now: Date = new Date(),
): DiscoveryScore {
  const description = (input.description ?? "").trim();
  const descriptionPoints =
    description.length >= 80 ? 20 : description.length >= 40 ? 16 : description.length > 0 ? 10 : 0;

  let homepagePoints = 0;
  if (input.homepage && /^https?:\/\//i.test(input.homepage.trim())) homepagePoints = 15;

  const stars = Math.max(0, input.stars);
  const starsPoints = Math.min(20, Math.round(Math.log10(stars + 1) * 7));

  const forks = Math.max(0, input.forks);
  const forksPoints = Math.min(10, Math.round(Math.log10(forks + 1) * 5));

  const languagePoints = input.language ? 10 : 0;

  let recencyPoints = 0;
  let recencyDetail = "No push date";
  if (input.pushedAt) {
    const pushed = new Date(input.pushedAt).getTime();
    if (Number.isFinite(pushed)) {
      const days = Math.max(0, Math.floor((now.getTime() - pushed) / 86_400_000));
      recencyPoints = days <= 30 ? 15 : days <= 90 ? 12 : days <= 180 ? 8 : days <= 365 ? 4 : 0;
      recencyDetail = `Pushed ${days}d ago`;
    }
  }
  if (input.isArchived) recencyPoints = 0;

  const issues = Math.max(0, input.openIssues);
  const issuesPoints =
    issues <= Math.max(3, stars * 0.05) ? 10 : issues <= Math.max(10, stars * 0.15) ? 6 : 2;

  const signals: DiscoverySignal[] = [
    {
      key: "description",
      points: descriptionPoints,
      max: 20,
      detail: description ? `${description.length} chars` : "No description",
    },
    {
      key: "homepage",
      points: homepagePoints,
      max: 15,
      detail: input.homepage ? "Homepage / demo link" : "No homepage or demo",
    },
    { key: "stars", points: starsPoints, max: 20, detail: `${stars} stars` },
    { key: "forks", points: forksPoints, max: 10, detail: `${forks} forks` },
    {
      key: "language",
      points: languagePoints,
      max: 10,
      detail: input.language ?? "No primary language",
    },
    { key: "recency", points: recencyPoints, max: 15, detail: recencyDetail },
    { key: "issues", points: issuesPoints, max: 10, detail: `${issues} open issues` },
  ];
  const raw = signals.reduce((sum, signal) => sum + signal.points, 0);
  const score = Math.max(0, Math.min(100, Math.round(raw)));
  return { score, tier: discoveryTier(score), signals };
}

// ---------------------------------------------------------------------------
// Year in review
// ---------------------------------------------------------------------------

export interface YearReview {
  year: number;
  totals: { views: number; clones: number; uniqueViews: number; uniqueClones: number };
  months: Array<{ month: number; views: number; clones: number }>;
  bestMonth: { month: number; views: number } | null;
  busiestDay: DailyPoint | null;
  topRepo: { fullName: string; views: number } | null;
  priorYearViews: number;
  growthPercent: number | null;
  longestStreak: number;
  activeDays: number;
  daysWithData: number;
}

export function computeLongestStreak(points: DailyPoint[]): number {
  const sorted = sortSeries(points).filter((point) => point.views > 0);
  let longest = 0;
  let current = 0;
  let previous: Date | null = null;
  for (const point of sorted) {
    const date = parseIsoDate(point.date);
    if (previous && isoDate(addDays(previous, 1)) === point.date) current += 1;
    else current = 1;
    previous = date;
    longest = Math.max(longest, current);
  }
  return longest;
}

export function buildYearReview(analytics: RepoAnalytics[], year: number): YearReview {
  const combined = aggregateSeries(analytics.map((item) => item.snapshot.daily));
  const inYear = combined.filter((point) => point.date.startsWith(`${year}-`));
  const totals = sumPoints(inYear);
  const months = Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    views: 0,
    clones: 0,
  }));
  for (const point of inYear) {
    const month = Number(point.date.slice(5, 7));
    if (month >= 1 && month <= 12) {
      months[month - 1]!.views += point.views;
      months[month - 1]!.clones += point.clones;
    }
  }
  const bestMonth =
    inYear.length > 0
      ? months.reduce((best, item) => (item.views > best.views ? item : best), months[0]!)
      : null;
  const busiestDay = inYear.reduce<DailyPoint | null>(
    (best, point) => (!best || point.views > best.views ? point : best),
    null,
  );
  const priorYearViews = combined
    .filter((point) => point.date.startsWith(`${year - 1}-`))
    .reduce((sum, point) => sum + point.views, 0);
  let topRepo: { fullName: string; views: number } | null = null;
  for (const item of analytics) {
    const views = item.snapshot.daily
      .filter((point) => point.date.startsWith(`${year}-`))
      .reduce((sum, point) => sum + point.views, 0);
    if (views > 0 && (!topRepo || views > topRepo.views)) {
      topRepo = { fullName: item.fullName, views };
    }
  }
  return {
    year,
    totals: {
      views: totals.views,
      clones: totals.clones,
      uniqueViews: totals.uniqueViews,
      uniqueClones: totals.uniqueClones,
    },
    months,
    bestMonth: bestMonth && bestMonth.views > 0 ? bestMonth : null,
    busiestDay,
    topRepo,
    priorYearViews,
    growthPercent:
      priorYearViews > 0
        ? Math.round(((totals.views - priorYearViews) / priorYearViews) * 1000) / 10
        : null,
    longestStreak: computeLongestStreak(inYear),
    activeDays: inYear.filter((point) => point.views > 0).length,
    daysWithData: inYear.length,
  };
}

// ---------------------------------------------------------------------------
// Streak
// ---------------------------------------------------------------------------

export interface StreakSummary {
  current: number;
  longest: number;
  activeDays: number;
  totalDays: number;
  strip: Array<{ date: string; views: number; active: boolean }>;
}

export function buildStreakSummary(points: DailyPoint[]): StreakSummary {
  const sorted = sortSeries(points);
  const deduped = new Map(sorted.map((point) => [point.date, point]));
  const unique = Array.from(deduped.values());
  const current = streakDays(unique);
  const latest = unique.length > 0 ? parseIsoDate(unique[unique.length - 1]!.date) : new Date();
  const strip: StreakSummary["strip"] = [];
  for (let offset = 13; offset >= 0; offset -= 1) {
    const date = isoDate(addDays(latest, -offset));
    const point = deduped.get(date);
    strip.push({ date, views: point?.views ?? 0, active: (point?.views ?? 0) > 0 });
  }
  return {
    current,
    longest: computeLongestStreak(unique),
    activeDays: unique.filter((point) => point.views > 0).length,
    totalDays: unique.length,
    strip,
  };
}

export function buildStreakFromAnalytics(analytics: RepoAnalytics[]): StreakSummary {
  return buildStreakSummary(aggregateSeries(analytics.map((item) => item.snapshot.daily)));
}

// ---------------------------------------------------------------------------
// Hidden gems
// ---------------------------------------------------------------------------

export interface HiddenGem {
  fullName: string;
  name: string;
  description: string | null;
  stars: number;
  views: number;
  clones: number;
  viewsPerStar: number;
  language: string | null;
}

export function buildHiddenGems(
  analytics: RepoAnalytics[],
  options: { maxStars?: number; limit?: number } = {},
): HiddenGem[] {
  const maxStars = options.maxStars ?? 100;
  const limit = options.limit ?? 5;
  return analytics
    .map((item) => {
      const snapshot = item.snapshot;
      const stars = Math.max(0, snapshot.stars);
      const views = snapshot.lifetime.views;
      return {
        fullName: item.fullName,
        name: item.name,
        description: snapshot.description,
        stars,
        views,
        clones: snapshot.lifetime.clones,
        viewsPerStar: Math.round((views / Math.max(1, stars)) * 10) / 10,
        language: snapshot.language,
      };
    })
    .filter((item) => item.stars <= maxStars && item.views > 0)
    .sort(
      (a, b) =>
        b.viewsPerStar - a.viewsPerStar || b.views - a.views || a.name.localeCompare(b.name),
    )
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Most cloned
// ---------------------------------------------------------------------------

export interface ClonedRepo {
  fullName: string;
  name: string;
  clones: number;
  uniqueClones: number;
  recentClones: number;
  sharePercent: number;
  stars: number;
}

export function buildMostCloned(
  analytics: RepoAnalytics[],
  limit = 5,
): {
  repos: ClonedRepo[];
  totalClones: number;
  totalUniqueClones: number;
  recentClones: number;
} {
  const totalClones = analytics.reduce((sum, item) => sum + item.snapshot.lifetime.clones, 0);
  const totalUniqueClones = analytics.reduce(
    (sum, item) => sum + item.snapshot.lifetime.uniqueClonesDailySum,
    0,
  );
  const recentByRepo = new Map(
    analytics.map((item) => [
      item.repositoryId,
      filterPeriod(item.snapshot.daily, 30).reduce((sum, point) => sum + point.clones, 0),
    ]),
  );
  const repos = analytics
    .map((item) => {
      const clones = item.snapshot.lifetime.clones;
      return {
        fullName: item.fullName,
        name: item.name,
        clones,
        uniqueClones: item.snapshot.lifetime.uniqueClonesDailySum,
        recentClones: recentByRepo.get(item.repositoryId) ?? 0,
        sharePercent: totalClones > 0 ? Math.round((clones / totalClones) * 1000) / 10 : 0,
        stars: item.snapshot.stars,
      };
    })
    .filter((item) => item.clones > 0)
    .sort(
      (a, b) =>
        b.clones - a.clones || b.recentClones - a.recentClones || a.name.localeCompare(b.name),
    )
    .slice(0, limit);
  const recentClones = Array.from(recentByRepo.values()).reduce((sum, value) => sum + value, 0);
  return { repos, totalClones, totalUniqueClones, recentClones };
}

// ---------------------------------------------------------------------------
// Portfolio helper
// ---------------------------------------------------------------------------

export function portfolioTopRepos(profile: PublicProfile, limit = 3): PublicRepoSummary[] {
  return [...profile.repos]
    .filter((repo) => !repo.isFork)
    .sort((a, b) => b.stars - a.stars || b.forks - a.forks || a.name.localeCompare(b.name))
    .slice(0, limit);
}
