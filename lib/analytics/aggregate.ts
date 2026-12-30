import { addDays, daysBetween, isoDate } from "@/lib/format";
import { languageColor } from "@/lib/languages";
import type {
  DailyPoint,
  GrowthResult,
  ImpactBreakdown,
  LanguageSlice,
  MetricValue,
  PathEntry,
  PublicProfile,
  PublicProfileStats,
  PublicRepoSummary,
  PublicSnapshotPayload,
  PublicUser,
  ReferrerEntry,
  RepoAnalytics,
} from "@/lib/analytics/types";

export function buildPublicProfile(
  user: PublicUser,
  repos: PublicRepoSummary[],
  now: Date = new Date(),
): PublicProfile {
  const ownRepos = repos.filter((repo) => !repo.isFork);
  const stars = repos.reduce((sum, repo) => sum + repo.stars, 0);
  const forks = repos.reduce((sum, repo) => sum + repo.forks, 0);
  const watchers = repos.reduce((sum, repo) => sum + repo.watchers, 0);
  const openIssues = repos.reduce((sum, repo) => sum + repo.openIssues, 0);

  const topRepos = [...repos]
    .sort((a, b) => b.stars - a.stars || b.forks - a.forks || a.name.localeCompare(b.name))
    .slice(0, 10);

  const counts = new Map<string, number>();
  for (const repo of ownRepos) {
    if (!repo.language) continue;
    counts.set(repo.language, (counts.get(repo.language) ?? 0) + 1);
  }
  const totalCount = Array.from(counts.values()).reduce((sum, count) => sum + count, 0);
  const languageCounts = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, count], index) => ({
      name,
      count,
      percent: totalCount > 0 ? (count / totalCount) * 100 : 0,
      color: languageColor(name, index),
    }));

  const created = new Date(user.createdAt);
  const ageDays = Number.isNaN(created.getTime()) ? 0 : daysBetween(created, now);
  const stats: PublicProfileStats = {
    stars,
    forks,
    watchers,
    openIssues,
    accountAgeDays: ageDays,
    accountAgeYears: Math.floor(ageDays / 365),
    topRepos,
    languageCounts,
  };

  return { user, repos, stats };
}

/**
 * Build a clearly-labeled demo profile from seeded snapshots so every card can
 * be previewed for the synthetic `repopulse-demo` fixture. Callers must only
 * use this when every snapshot is flagged `isDemo`; cards still render the
 * "Demo data" label from the snapshot flags.
 */
export function buildDemoProfile(
  username: string,
  analytics: RepoAnalytics[],
  now: Date = new Date(),
): PublicProfile {
  const snapshots = analytics.map((item) => item.snapshot);
  const repos: PublicRepoSummary[] = snapshots.map((snapshot, index) => ({
    id: index + 1,
    name: snapshot.repo,
    fullName: snapshot.fullName,
    owner: snapshot.owner,
    description: snapshot.description,
    htmlUrl: snapshot.htmlUrl ?? `https://github.com/${snapshot.fullName}`,
    homepage: null,
    language: snapshot.language,
    stars: snapshot.stars,
    forks: snapshot.forks,
    watchers: snapshot.watchers,
    openIssues: snapshot.openIssues,
    isPrivate: false,
    isFork: false,
    isArchived: false,
    createdAt: snapshot.lifetime.since ?? snapshot.generatedAt,
    pushedAt: snapshot.lifetime.lastDate,
    defaultBranch: "main",
  }));
  const earliest = snapshots
    .map((snapshot) => snapshot.lifetime.since)
    .filter((value): value is string => Boolean(value))
    .sort()[0];
  const user: PublicUser = {
    login: username,
    name: "RepoPulse Demo",
    avatarUrl: "",
    bio: "Synthetic demo data — not a real GitHub account.",
    company: null,
    location: null,
    blog: null,
    htmlUrl: `https://github.com/${username}`,
    followers: 0,
    following: 0,
    publicRepos: snapshots.length,
    createdAt: earliest
      ? `${earliest}T00:00:00.000Z`
      : (snapshots[0]?.generatedAt ?? now.toISOString()),
  };
  return buildPublicProfile(user, repos, now);
}

// ---------------------------------------------------------------------------
// Daily series helpers
// ---------------------------------------------------------------------------

export function sortSeries(points: DailyPoint[]): DailyPoint[] {
  return [...points].sort((a, b) => a.date.localeCompare(b.date));
}

export function latestDate(points: DailyPoint[]): string | null {
  if (points.length === 0) return null;
  return points.reduce((max, point) => (point.date > max ? point.date : max), points[0]!.date);
}

export function earliestDate(points: DailyPoint[]): string | null {
  if (points.length === 0) return null;
  return points.reduce((min, point) => (point.date < min ? point.date : min), points[0]!.date);
}

function parseIsoDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

/** Points in the trailing `period` calendar days ending at `endDate` (or latest point). */
export function filterPeriod(points: DailyPoint[], period: number, endDate?: string): DailyPoint[] {
  const sorted = sortSeries(points);
  const end = endDate ?? latestDate(sorted) ?? isoDate(new Date());
  const start = isoDate(addDays(parseIsoDate(end), -(period - 1)));
  return sorted.filter((point) => point.date >= start && point.date <= end);
}

export function sumPoints(points: DailyPoint[]): {
  views: number;
  uniqueViews: number;
  clones: number;
  uniqueClones: number;
  days: number;
} {
  return points.reduce(
    (acc, point) => ({
      views: acc.views + point.views,
      uniqueViews: acc.uniqueViews + point.uniqueViews,
      clones: acc.clones + point.clones,
      uniqueClones: acc.uniqueClones + point.uniqueClones,
      days: acc.days + 1,
    }),
    { views: 0, uniqueViews: 0, clones: 0, uniqueClones: 0, days: 0 },
  );
}

/** Merge multiple repositories' daily series by date (sums every field). */
export function aggregateSeries(seriesList: DailyPoint[][]): DailyPoint[] {
  const map = new Map<string, DailyPoint>();
  for (const series of seriesList) {
    for (const point of series) {
      const existing = map.get(point.date);
      if (existing) {
        existing.views += point.views;
        existing.uniqueViews += point.uniqueViews;
        existing.clones += point.clones;
        existing.uniqueClones += point.uniqueClones;
      } else {
        map.set(point.date, { ...point });
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function metricValue(point: DailyPoint, metric: "views" | "clones"): number {
  return metric === "clones" ? point.clones : point.views;
}

/**
 * Compare the trailing `period` calendar days against the preceding `period`
 * days. Missing days count as zero; `partial` is true when collected history
 * begins after the current window starts.
 */
export function computeGrowth(
  points: DailyPoint[],
  period: number,
  metric: "views" | "clones" = "views",
  anchorDate?: string,
): GrowthResult {
  const sorted = sortSeries(points);
  const anchor = anchorDate ?? latestDate(sorted) ?? isoDate(new Date());
  const anchorDateObj = parseIsoDate(anchor);
  const currentStart = isoDate(addDays(anchorDateObj, -(period - 1)));
  const previousEnd = isoDate(addDays(anchorDateObj, -period));
  const previousStart = isoDate(addDays(parseIsoDate(previousEnd), -(period - 1)));

  let current = 0;
  let previous = 0;
  let currentDays = 0;
  let previousDays = 0;
  for (const point of sorted) {
    const value = metricValue(point, metric);
    if (point.date >= currentStart && point.date <= anchor) {
      current += value;
      currentDays += 1;
    } else if (point.date >= previousStart && point.date <= previousEnd) {
      previous += value;
      previousDays += 1;
    }
  }

  const first = earliestDate(sorted);
  const partial = first !== null && first > currentStart;
  let changePercent: number | null;
  let direction: GrowthResult["direction"];
  if (previous === 0) {
    changePercent = null;
    direction = current > 0 ? "new" : "flat";
  } else {
    changePercent = ((current - previous) / previous) * 100;
    direction = Math.abs(changePercent) < 0.05 ? "flat" : changePercent > 0 ? "up" : "down";
  }

  return { current, previous, changePercent, currentDays, previousDays, partial, direction };
}

/** Consecutive days with at least one view, counting back from the latest day. */
export function streakDays(points: DailyPoint[]): number {
  const sorted = sortSeries(points);
  if (sorted.length === 0) return 0;
  let streak = 0;
  let expected: string | null = null;
  for (let index = sorted.length - 1; index >= 0; index -= 1) {
    const point = sorted[index]!;
    if (point.views <= 0) break;
    if (expected !== null && point.date !== expected) break;
    streak += 1;
    expected = isoDate(addDays(parseIsoDate(point.date), -1));
  }
  return streak;
}

export interface BucketPoint extends DailyPoint {
  startDate: string;
  endDate: string;
}

/** Group a series into at most `maxBuckets` chronological buckets (for bar charts). */
export function bucketSeries(points: DailyPoint[], maxBuckets = 30): BucketPoint[] {
  const sorted = sortSeries(points);
  if (sorted.length === 0) return [];
  const size = Math.max(1, Math.ceil(sorted.length / maxBuckets));
  const buckets: BucketPoint[] = [];
  for (let index = 0; index < sorted.length; index += size) {
    const chunk = sorted.slice(index, index + size);
    const first = chunk[0]!;
    const last = chunk[chunk.length - 1]!;
    const sums = sumPoints(chunk);
    buckets.push({
      date: last.date,
      startDate: first.date,
      endDate: last.date,
      views: sums.views,
      uniqueViews: sums.uniqueViews,
      clones: sums.clones,
      uniqueClones: sums.uniqueClones,
    });
  }
  return buckets;
}

export function peakDay(points: DailyPoint[]): DailyPoint | null {
  let best: DailyPoint | null = null;
  for (const point of points) {
    if (!best || point.views > best.views) best = point;
  }
  return best;
}

export function averagePerDay(points: DailyPoint[]): number {
  if (points.length === 0) return 0;
  return sumPoints(points).views / points.length;
}

// ---------------------------------------------------------------------------
// Connected analytics helpers
// ---------------------------------------------------------------------------

export function aggregateReferrers(analytics: RepoAnalytics[], limit = 8): ReferrerEntry[] {
  const map = new Map<string, ReferrerEntry>();
  for (const item of analytics) {
    for (const referrer of item.snapshot.referrers) {
      const key = referrer.referrer.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.count += referrer.count;
        existing.uniques += referrer.uniques;
      } else {
        map.set(key, { ...referrer });
      }
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count || b.uniques - a.uniques)
    .slice(0, limit);
}

export function aggregatePaths(analytics: RepoAnalytics[], limit = 8): PathEntry[] {
  const map = new Map<string, PathEntry>();
  for (const item of analytics) {
    for (const entry of item.snapshot.paths) {
      const key = entry.path;
      const existing = map.get(key);
      if (existing) {
        existing.count += entry.count;
        existing.uniques += entry.uniques;
      } else {
        map.set(key, { ...entry });
      }
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count || b.uniques - a.uniques)
    .slice(0, limit);
}

export function rankAnalytics(
  analytics: RepoAnalytics[],
  metric: MetricValue,
): Array<{ item: RepoAnalytics; value: number }> {
  return analytics
    .map((item) => {
      const value =
        metric === "views"
          ? item.snapshot.lifetime.views
          : metric === "clones"
            ? item.snapshot.lifetime.clones
            : metric === "stars"
              ? item.snapshot.stars
              : item.snapshot.forks;
      return { item, value };
    })
    .sort((a, b) => b.value - a.value || a.item.name.localeCompare(b.item.name));
}

export const MILESTONES = [1_000, 10_000, 100_000, 1_000_000, 10_000_000] as const;

export function milestoneReached(views: number): number | null {
  let reached: number | null = null;
  for (const milestone of MILESTONES) {
    if (views >= milestone) reached = milestone;
  }
  return reached;
}

export function nextMilestone(views: number): number | null {
  for (const milestone of MILESTONES) {
    if (views < milestone) return milestone;
  }
  return null;
}

export function milestoneLabel(value: number): string {
  if (value >= 1_000_000) return `${value / 1_000_000}M`;
  if (value >= 1_000) return `${value / 1_000}k`;
  return String(value);
}

/**
 * Developer Impact Score — transparent public engagement formula.
 * raw = 3*stars + 5*forks + 2*followers + 1*publicRepos
 * score = round(100 * raw / (raw + 250))  (saturating, 0–100)
 */
export function computeImpactScore(input: {
  stars: number;
  forks: number;
  followers: number;
  publicRepos: number;
}): ImpactBreakdown {
  const safe = (value: number) => (Number.isFinite(value) && value > 0 ? value : 0);
  const components: ImpactBreakdown["components"] = [
    { key: "stars", value: safe(input.stars), weighted: 3 * safe(input.stars) },
    { key: "forks", value: safe(input.forks), weighted: 5 * safe(input.forks) },
    { key: "followers", value: safe(input.followers), weighted: 2 * safe(input.followers) },
    { key: "repos", value: safe(input.publicRepos), weighted: 1 * safe(input.publicRepos) },
  ];
  const raw = components.reduce((sum, component) => sum + component.weighted, 0);
  const score = raw <= 0 ? 0 : Math.min(100, Math.round((100 * raw) / (raw + 250)));
  const tier: ImpactBreakdown["tier"] =
    score >= 75 ? "luminary" : score >= 50 ? "maintainer" : score >= 25 ? "builder" : "emerging";
  return { score, tier, raw, components };
}

// ---------------------------------------------------------------------------
// Snapshot payload guard
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isDailyPoint(value: unknown): value is DailyPoint {
  return (
    isRecord(value) &&
    typeof value.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.date) &&
    isFiniteNumber(value.views) &&
    isFiniteNumber(value.uniqueViews) &&
    isFiniteNumber(value.clones) &&
    isFiniteNumber(value.uniqueClones)
  );
}

/** Runtime validation for JSON read from PublicMetricSnapshot.payload. */
export function parseSnapshotPayload(value: unknown): PublicSnapshotPayload | null {
  if (!isRecord(value) || value.version !== 1) return null;
  if (typeof value.owner !== "string" || typeof value.repo !== "string") return null;
  if (!isRecord(value.lifetime)) return null;
  if (
    !Array.isArray(value.daily) ||
    !Array.isArray(value.referrers) ||
    !Array.isArray(value.paths)
  ) {
    return null;
  }
  if (!value.daily.every(isDailyPoint)) return null;
  return value as unknown as PublicSnapshotPayload;
}

export function snapshotViewSlice(payload: PublicSnapshotPayload, period: number): DailyPoint[] {
  return filterPeriod(payload.daily, period);
}

export function languageSlicesForCard(slices: LanguageSlice[], maxItems = 6): LanguageSlice[] {
  const sorted = [...slices].sort((a, b) => b.value - a.value);
  if (sorted.length <= maxItems) return sorted;
  const head = sorted.slice(0, maxItems);
  const rest = sorted.slice(maxItems);
  const value = rest.reduce((sum, item) => sum + item.value, 0);
  const percent = rest.reduce((sum, item) => sum + item.percent, 0);
  return [...head, { name: "Other", value, percent, color: "#6e7681" }];
}
