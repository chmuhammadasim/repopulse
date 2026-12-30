export interface PublicUser {
  login: string;
  name: string | null;
  avatarUrl: string;
  bio: string | null;
  company: string | null;
  location: string | null;
  blog: string | null;
  htmlUrl: string;
  followers: number;
  following: number;
  publicRepos: number;
  createdAt: string;
}

export interface PublicRepoSummary {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  description: string | null;
  htmlUrl: string;
  homepage: string | null;
  language: string | null;
  stars: number;
  forks: number;
  watchers: number;
  openIssues: number;
  isPrivate: boolean;
  isFork: boolean;
  isArchived: boolean;
  createdAt: string;
  pushedAt: string | null;
  defaultBranch: string;
}

export interface LanguageSlice {
  name: string;
  value: number;
  percent: number;
  color: string;
}

export interface LanguageBreakdown {
  source: "bytes" | "repositories";
  items: LanguageSlice[];
}

export interface PublicProfileStats {
  stars: number;
  forks: number;
  watchers: number;
  openIssues: number;
  accountAgeDays: number;
  accountAgeYears: number;
  topRepos: PublicRepoSummary[];
  languageCounts: Array<{ name: string; count: number; percent: number; color: string }>;
}

export interface PublicProfile {
  user: PublicUser;
  repos: PublicRepoSummary[];
  stats: PublicProfileStats;
}

export interface DailyPoint {
  /** YYYY-MM-DD (UTC) */
  date: string;
  views: number;
  uniqueViews: number;
  clones: number;
  uniqueClones: number;
}

export interface ReferrerEntry {
  referrer: string;
  count: number;
  uniques: number;
}

export interface PathEntry {
  path: string;
  title: string;
  count: number;
  uniques: number;
}

/**
 * Sanitized payload stored in PublicMetricSnapshot and consumed by public SVG
 * renderers. It contains no credentials and no private repository data.
 */
export interface PublicSnapshotPayload {
  version: 1;
  owner: string;
  repo: string;
  fullName: string;
  isDemo?: boolean;
  stars: number;
  forks: number;
  watchers: number;
  openIssues: number;
  language: string | null;
  htmlUrl: string | null;
  description: string | null;
  lifetime: {
    views: number;
    uniqueViewsDailySum: number;
    clones: number;
    uniqueClonesDailySum: number;
    since: string | null;
    lastDate: string | null;
    daysCollected: number;
    lastSyncAt: string;
  };
  daily: DailyPoint[];
  referrers: ReferrerEntry[];
  paths: PathEntry[];
  generatedAt: string;
}

export interface RepoAnalytics {
  repositoryId: string;
  owner: string;
  name: string;
  fullName: string;
  snapshot: PublicSnapshotPayload;
}

export type MetricValue = "views" | "clones" | "stars" | "forks";

export interface GrowthResult {
  current: number;
  previous: number;
  changePercent: number | null;
  currentDays: number;
  previousDays: number;
  partial: boolean;
  direction: "up" | "down" | "flat" | "new";
}

export interface ImpactBreakdown {
  score: number;
  tier: "emerging" | "builder" | "maintainer" | "luminary";
  raw: number;
  components: Array<{
    key: "stars" | "forks" | "followers" | "repos";
    value: number;
    weighted: number;
  }>;
}
