import type { PrismaClient } from "@prisma/client";
import { getDb } from "@/lib/db";
import { addDays, isoDate } from "@/lib/format";
import { computeGrowth, streakDays } from "@/lib/analytics/aggregate";
import type { DailyPoint, GrowthResult, PathEntry, ReferrerEntry } from "@/lib/analytics/types";
import { installationAccessWhere, resolveRole, type Role } from "@/lib/access";

export const DASHBOARD_RANGES = [7, 30, 90, 365] as const;
export type DashboardRange = (typeof DASHBOARD_RANGES)[number];

export function normalizeDays(input: string | number | null | undefined): DashboardRange {
  const value = Number(input);
  return (DASHBOARD_RANGES as readonly number[]).includes(value) ? (value as DashboardRange) : 30;
}

export interface DashboardInstallation {
  id: string;
  installationId: string;
  accountLogin: string;
  accountType: string;
  suspended: boolean;
  createdAt: string;
  repoCount: number;
  lastSyncedAt: string | null;
  memberRole: Role;
  memberCount: number;
}

export interface DashboardRepo {
  id: string;
  installationRecordId: string;
  accountLogin: string;
  owner: string;
  name: string;
  fullName: string;
  description: string | null;
  htmlUrl: string | null;
  language: string | null;
  stars: number;
  forks: number;
  watchers: number;
  openIssues: number;
  isPrivate: boolean;
  isPublic: boolean;
  hasPublicSnapshot: boolean;
  lastSyncedAt: string | null;
  lifetimeViews: number;
  lifetimeUniqueViews: number;
  lifetimeClones: number;
  lifetimeUniqueClones: number;
  daysCollected: number;
  since: string | null;
  rangeViews: number;
  rangeUniqueViews: number;
  rangeClones: number;
  rangeUniqueClones: number;
}

export interface DashboardTotals {
  lifetimeViews: number;
  lifetimeUniqueViews: number;
  lifetimeClones: number;
  lifetimeUniqueClones: number;
  rangeViews: number;
  rangeUniqueViews: number;
  rangeClones: number;
  rangeUniqueClones: number;
  previousViews: number;
  previousUniqueViews: number;
  previousClones: number;
  previousUniqueClones: number;
  viewsGrowthPercent: number | null;
  uniqueViewsGrowthPercent: number | null;
  clonesGrowthPercent: number | null;
  uniqueClonesGrowthPercent: number | null;
  viewsDirection: GrowthResult["direction"];
  clonesDirection: GrowthResult["direction"];
  reposCount: number;
  publicReposCount: number;
  connectedReposCount: number;
  syncedReposCount: number;
  daysWithData: number;
  streakDays: number;
  partial: boolean;
}

export interface DashboardJob {
  id: string;
  jobType: string;
  status: string;
  startedAt: string;
  finishedAt: string | null;
  error: string | null;
}

export interface DashboardLog {
  id: string;
  level: string;
  message: string;
  createdAt: string;
  installationLogin: string | null;
}

export interface DashboardData {
  days: DashboardRange;
  rangeStart: string;
  rangeEnd: string;
  hasInstallations: boolean;
  installations: DashboardInstallation[];
  repos: DashboardRepo[];
  totals: DashboardTotals;
  series: DailyPoint[];
  previousSeries: DailyPoint[];
  topRepos: Array<{
    id: string;
    name: string;
    fullName: string;
    views: number;
    clones: number;
    lifetimeViews: number;
  }>;
  referrers: ReferrerEntry[];
  paths: PathEntry[];
  referrerSnapshotDate: string | null;
  pathSnapshotDate: string | null;
  syncJobs: DashboardJob[];
  syncLogs: DashboardLog[];
  scheduledJob: DashboardJob | null;
  lastSyncedAt: string | null;
}

function emptyTotals(): DashboardTotals {
  return {
    lifetimeViews: 0,
    lifetimeUniqueViews: 0,
    lifetimeClones: 0,
    lifetimeUniqueClones: 0,
    rangeViews: 0,
    rangeUniqueViews: 0,
    rangeClones: 0,
    rangeUniqueClones: 0,
    previousViews: 0,
    previousUniqueViews: 0,
    previousClones: 0,
    previousUniqueClones: 0,
    viewsGrowthPercent: null,
    uniqueViewsGrowthPercent: null,
    clonesGrowthPercent: null,
    uniqueClonesGrowthPercent: null,
    viewsDirection: "flat",
    clonesDirection: "flat",
    reposCount: 0,
    publicReposCount: 0,
    connectedReposCount: 0,
    syncedReposCount: 0,
    daysWithData: 0,
    streakDays: 0,
    partial: false,
  };
}

function growthPercent(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

function directionFor(current: number, previous: number): GrowthResult["direction"] {
  if (previous <= 0) return current > 0 ? "new" : "flat";
  const pct = ((current - previous) / previous) * 100;
  return Math.abs(pct) < 0.05 ? "flat" : pct > 0 ? "up" : "down";
}

function dateRange(days: number, today: Date) {
  const end = new Date(`${isoDate(today)}T00:00:00.000Z`);
  const start = addDays(end, -(days - 1));
  const previousEnd = addDays(start, -1);
  const previousStart = addDays(previousEnd, -(days - 1));
  return { start, end, previousStart, previousEnd };
}

function fillSeries(points: DailyPoint[], start: Date, end: Date): DailyPoint[] {
  const byDate = new Map(points.map((point) => [point.date, point]));
  const result: DailyPoint[] = [];
  for (let cursor = start; cursor <= end; cursor = addDays(cursor, 1)) {
    const date = isoDate(cursor);
    result.push(byDate.get(date) ?? { date, views: 0, uniqueViews: 0, clones: 0, uniqueClones: 0 });
  }
  return result;
}

function sum(pointList: DailyPoint[]) {
  return pointList.reduce(
    (acc, point) => ({
      views: acc.views + point.views,
      uniqueViews: acc.uniqueViews + point.uniqueViews,
      clones: acc.clones + point.clones,
      uniqueClones: acc.uniqueClones + point.uniqueClones,
    }),
    { views: 0, uniqueViews: 0, clones: 0, uniqueClones: 0 },
  );
}

type RepoScope = Awaited<ReturnType<typeof loadUserRepos>>["repos"][number];

async function loadUserRepos(db: PrismaClient, userId: string) {
  const installations = await db.gitHubInstallation.findMany({
    where: installationAccessWhere(userId),
    include: {
      repositories: {
        orderBy: { name: "asc" },
      },
      members: { where: { userId }, select: { role: true }, take: 1 },
      _count: { select: { members: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  const repos = installations.flatMap((installation) =>
    installation.repositories.map((repo) => ({
      ...repo,
      installationRecordId: installation.id,
      accountLogin: installation.accountLogin,
    })),
  );
  return { installations, repos, userId };
}

async function loadTrafficContext(db: PrismaClient, repos: RepoScope[], days: number, today: Date) {
  const repoIds = repos.map((repo) => repo.id);
  const { start, end, previousStart, previousEnd } = dateRange(days, today);
  const [
    lifetimeGroups,
    rangeGroups,
    previousGroups,
    seriesGroups,
    lifetimeBounds,
    publicSnapshots,
    distinctDays,
  ] = await Promise.all([
    db.dailyTraffic.groupBy({
      by: ["repositoryId"],
      where: { repositoryId: { in: repoIds } },
      _sum: { views: true, uniqueViews: true, clones: true, uniqueClones: true },
      _count: { _all: true },
    }),
    db.dailyTraffic.groupBy({
      by: ["repositoryId"],
      where: { repositoryId: { in: repoIds }, date: { gte: start, lte: end } },
      _sum: { views: true, uniqueViews: true, clones: true, uniqueClones: true },
    }),
    db.dailyTraffic.groupBy({
      by: ["repositoryId"],
      where: { repositoryId: { in: repoIds }, date: { gte: previousStart, lte: previousEnd } },
      _sum: { views: true, uniqueViews: true, clones: true, uniqueClones: true },
    }),
    db.dailyTraffic.groupBy({
      by: ["date"],
      where: { repositoryId: { in: repoIds }, date: { gte: previousStart, lte: end } },
      _sum: { views: true, uniqueViews: true, clones: true, uniqueClones: true },
      orderBy: { date: "asc" },
    }),
    db.dailyTraffic.groupBy({
      by: ["repositoryId"],
      where: { repositoryId: { in: repoIds } },
      _min: { date: true },
    }),
    db.publicMetricSnapshot.findMany({
      where: { repositoryId: { in: repoIds }, kind: "analytics" },
      select: { repositoryId: true },
    }),
    db.dailyTraffic.findMany({
      where: { repositoryId: { in: repoIds } },
      distinct: ["date"],
      select: { date: true },
    }),
  ]);

  const lifetimeMap = new Map(lifetimeGroups.map((group) => [group.repositoryId, group]));
  const rangeMap = new Map(rangeGroups.map((group) => [group.repositoryId, group]));
  const previousMap = new Map(previousGroups.map((group) => [group.repositoryId, group]));
  const sinceMap = new Map(
    lifetimeBounds.map((group) => [
      group.repositoryId,
      group._min.date ? isoDate(group._min.date) : null,
    ]),
  );
  const publicIds = new Set(publicSnapshots.map((row) => row.repositoryId));

  // Split the combined series into current/previous windows.
  const rawCurrent: DailyPoint[] = [];
  const rawPrevious: DailyPoint[] = [];
  for (const group of seriesGroups) {
    const date = isoDate(group.date);
    const point: DailyPoint = {
      date,
      views: group._sum.views ?? 0,
      uniqueViews: group._sum.uniqueViews ?? 0,
      clones: group._sum.clones ?? 0,
      uniqueClones: group._sum.uniqueClones ?? 0,
    };
    if (group.date >= start && group.date <= end) rawCurrent.push(point);
    else if (group.date >= previousStart && group.date <= previousEnd) rawPrevious.push(point);
  }

  const repoRows: DashboardRepo[] = repos.map((repo) => {
    const lifetime = lifetimeMap.get(repo.id);
    const range = rangeMap.get(repo.id);
    return {
      id: repo.id,
      installationRecordId: repo.installationRecordId,
      accountLogin: repo.accountLogin,
      owner: repo.owner,
      name: repo.name,
      fullName: repo.fullName,
      description: repo.description,
      htmlUrl: repo.htmlUrl,
      language: repo.language,
      stars: repo.stars,
      forks: repo.forks,
      watchers: repo.watchers,
      openIssues: repo.openIssues,
      isPrivate: repo.isPrivate,
      isPublic: repo.isPublic,
      hasPublicSnapshot: publicIds.has(repo.id),
      lastSyncedAt: repo.lastSyncedAt ? repo.lastSyncedAt.toISOString() : null,
      lifetimeViews: lifetime?._sum.views ?? 0,
      lifetimeUniqueViews: lifetime?._sum.uniqueViews ?? 0,
      lifetimeClones: lifetime?._sum.clones ?? 0,
      lifetimeUniqueClones: lifetime?._sum.uniqueClones ?? 0,
      daysCollected: lifetime?._count._all ?? 0,
      since: sinceMap.get(repo.id) ?? null,
      rangeViews: range?._sum.views ?? 0,
      rangeUniqueViews: range?._sum.uniqueViews ?? 0,
      rangeClones: range?._sum.clones ?? 0,
      rangeUniqueClones: range?._sum.uniqueClones ?? 0,
    };
  });

  const lifetime = sum(
    repoRows.map((repo) => ({
      date: "",
      views: repo.lifetimeViews,
      uniqueViews: repo.lifetimeUniqueViews,
      clones: repo.lifetimeClones,
      uniqueClones: repo.lifetimeUniqueClones,
    })),
  );
  const current = sum(
    repoRows.map((repo) => ({
      date: "",
      views: repo.rangeViews,
      uniqueViews: repo.rangeUniqueViews,
      clones: repo.rangeClones,
      uniqueClones: repo.rangeUniqueClones,
    })),
  );
  const previous = sum(
    repos.map((repo) => {
      const group = previousMap.get(repo.id);
      return {
        date: "",
        views: group?._sum.views ?? 0,
        uniqueViews: group?._sum.uniqueViews ?? 0,
        clones: group?._sum.clones ?? 0,
        uniqueClones: group?._sum.uniqueClones ?? 0,
      };
    }),
  );

  const currentSeries = fillSeries(rawCurrent, start, end);
  const previousSeries = fillSeries(rawPrevious, previousStart, previousEnd);

  return {
    repoRows,
    currentSeries,
    previousSeries,
    totals: {
      lifetimeViews: lifetime.views,
      lifetimeUniqueViews: lifetime.uniqueViews,
      lifetimeClones: lifetime.clones,
      lifetimeUniqueClones: lifetime.uniqueClones,
      rangeViews: current.views,
      rangeUniqueViews: current.uniqueViews,
      rangeClones: current.clones,
      rangeUniqueClones: current.uniqueClones,
      previousViews: previous.views,
      previousUniqueViews: previous.uniqueViews,
      previousClones: previous.clones,
      previousUniqueClones: previous.uniqueClones,
      viewsGrowthPercent: growthPercent(current.views, previous.views),
      uniqueViewsGrowthPercent: growthPercent(current.uniqueViews, previous.uniqueViews),
      clonesGrowthPercent: growthPercent(current.clones, previous.clones),
      uniqueClonesGrowthPercent: growthPercent(current.uniqueClones, previous.uniqueClones),
      viewsDirection: directionFor(current.views, previous.views),
      clonesDirection: directionFor(current.clones, previous.clones),
      daysWithData: distinctDays.length,
    },
    start,
    end,
    previousStart,
    previousEnd,
  };
}

function mapJob(job: {
  id: string;
  jobType: string;
  status: string;
  startedAt: Date;
  finishedAt: Date | null;
  error?: string | null;
}): DashboardJob {
  return {
    id: job.id,
    jobType: job.jobType,
    status: job.status,
    startedAt: job.startedAt.toISOString(),
    finishedAt: job.finishedAt ? job.finishedAt.toISOString() : null,
    error: job.error ?? null,
  };
}

export async function getDashboardData(
  userId: string,
  daysInput: string | number | null | undefined,
  now: Date = new Date(),
): Promise<DashboardData> {
  const days = normalizeDays(daysInput);
  const today = new Date(`${isoDate(now)}T00:00:00.000Z`);
  const empty = {
    days,
    rangeStart: isoDate(addDays(today, -(days - 1))),
    rangeEnd: isoDate(today),
    hasInstallations: false,
    installations: [],
    repos: [],
    totals: emptyTotals(),
    series: [] as DailyPoint[],
    previousSeries: [] as DailyPoint[],
    topRepos: [],
    referrers: [],
    paths: [],
    referrerSnapshotDate: null,
    pathSnapshotDate: null,
    syncJobs: [],
    syncLogs: [],
    scheduledJob: null,
    lastSyncedAt: null,
  } satisfies DashboardData;

  const db = getDb();
  const { installations, repos, userId: currentUserId } = await loadUserRepos(db, userId);
  if (installations.length === 0) return empty;

  const context = await loadTrafficContext(db, repos, days, today);
  const repoIds = repos.map((repo) => repo.id);
  const installationRecordIds = installations.map((installation) => installation.id);

  const [latestReferrerDate, latestPathDate, syncJobs, syncLogs, scheduled] = await Promise.all([
    db.referrerSnapshot.findFirst({
      where: { repositoryId: { in: repoIds } },
      orderBy: { snapshotDate: "desc" },
      select: { snapshotDate: true },
    }),
    db.popularPathSnapshot.findFirst({
      where: { repositoryId: { in: repoIds } },
      orderBy: { snapshotDate: "desc" },
      select: { snapshotDate: true },
    }),
    db.syncJob.findMany({
      where: { installationId: { in: installationRecordIds } },
      orderBy: { startedAt: "desc" },
      take: 8,
      select: {
        id: true,
        jobType: true,
        status: true,
        startedAt: true,
        finishedAt: true,
        error: true,
      },
    }),
    db.syncLog.findMany({
      where: { installationId: { in: installationRecordIds } },
      orderBy: { createdAt: "desc" },
      take: 15,
      select: { id: true, level: true, message: true, createdAt: true, installationId: true },
    }),
    db.syncJob.findFirst({
      where: { jobType: "scheduled-sync" },
      orderBy: { startedAt: "desc" },
      select: { id: true, jobType: true, status: true, startedAt: true, finishedAt: true },
    }),
  ]);

  const [referrerRows, pathRows] = await Promise.all([
    latestReferrerDate
      ? db.referrerSnapshot.findMany({
          where: { repositoryId: { in: repoIds }, snapshotDate: latestReferrerDate.snapshotDate },
          select: { repositoryId: true, referrer: true, count: true, uniques: true },
        })
      : Promise.resolve([]),
    latestPathDate
      ? db.popularPathSnapshot.findMany({
          where: { repositoryId: { in: repoIds }, snapshotDate: latestPathDate.snapshotDate },
          select: { repositoryId: true, path: true, title: true, count: true, uniques: true },
        })
      : Promise.resolve([]),
  ]);

  const referrersMap = new Map<string, ReferrerEntry>();
  for (const row of referrerRows) {
    const key = row.referrer.toLowerCase();
    const existing = referrersMap.get(key);
    if (existing) {
      existing.count += row.count;
      existing.uniques += row.uniques;
    } else {
      referrersMap.set(key, { referrer: row.referrer, count: row.count, uniques: row.uniques });
    }
  }
  const referrers = Array.from(referrersMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const pathsMap = new Map<string, PathEntry>();
  for (const row of pathRows) {
    const existing = pathsMap.get(row.path);
    if (existing) {
      existing.count += row.count;
      existing.uniques += row.uniques;
    } else {
      pathsMap.set(row.path, {
        path: row.path,
        title: row.title ?? "",
        count: row.count,
        uniques: row.uniques,
      });
    }
  }
  const paths = Array.from(pathsMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  // Streak: build a per-day combined series from the last 365 days.
  const streakStart = addDays(today, -364);
  const streakRows = await db.dailyTraffic.groupBy({
    by: ["date"],
    where: { repositoryId: { in: repoIds }, date: { gte: streakStart, lte: today } },
    _sum: { views: true },
    orderBy: { date: "asc" },
  });
  const streak = streakDays(
    streakRows.map((row) => ({
      date: isoDate(row.date),
      views: row._sum.views ?? 0,
      uniqueViews: 0,
      clones: 0,
      uniqueClones: 0,
    })),
  );

  const lastSyncedAtMs = repos.reduce<number | null>((max, repo) => {
    if (!repo.lastSyncedAt) return max;
    const time = repo.lastSyncedAt.getTime();
    return max === null || time > max ? time : max;
  }, null);
  const installationById = new Map(
    installations.map((installation) => [installation.id, installation]),
  );

  const topRepos = [...context.repoRows]
    .sort((a, b) => b.rangeViews - a.rangeViews || b.lifetimeViews - a.lifetimeViews)
    .slice(0, 5)
    .map((repo) => ({
      id: repo.id,
      name: repo.name,
      fullName: repo.fullName,
      views: repo.rangeViews,
      clones: repo.rangeClones,
      lifetimeViews: repo.lifetimeViews,
    }));

  return {
    days,
    rangeStart: isoDate(context.start),
    rangeEnd: isoDate(context.end),
    hasInstallations: true,
    installations: installations.map((installation) => {
      const installationRepos = repos.filter(
        (repo) => repo.installationRecordId === installation.id,
      );
      const latest = installationRepos.reduce<number | null>((max, repo) => {
        if (!repo.lastSyncedAt) return max;
        const time = repo.lastSyncedAt.getTime();
        return max === null || time > max ? time : max;
      }, null);
      return {
        id: installation.id,
        installationId: String(installation.installationId),
        accountLogin: installation.accountLogin,
        accountType: installation.accountType,
        suspended: Boolean(installation.suspendedAt),
        createdAt: installation.createdAt.toISOString(),
        repoCount: installationRepos.length,
        lastSyncedAt: latest ? new Date(latest).toISOString() : null,
        memberRole:
          resolveRole({
            userId: installation.userId === currentUserId ? currentUserId : null,
            memberRole: installation.members[0]?.role,
          }) ?? "VIEWER",
        memberCount: installation._count.members,
      };
    }),
    repos: context.repoRows,
    totals: {
      ...context.totals,
      reposCount: context.repoRows.length,
      publicReposCount: context.repoRows.filter((repo) => repo.isPublic && !repo.isPrivate).length,
      connectedReposCount: context.repoRows.filter((repo) => repo.hasPublicSnapshot).length,
      syncedReposCount: context.repoRows.filter((repo) => repo.lastSyncedAt !== null).length,
      streakDays: streak,
      // Collection is "partial" when the range starts before the earliest data.
      partial: context.repoRows.some(
        (repo) => repo.since !== null && repo.since > isoDate(context.start),
      ),
    },
    series: context.currentSeries,
    previousSeries: context.previousSeries,
    topRepos,
    referrers,
    paths,
    referrerSnapshotDate: latestReferrerDate ? isoDate(latestReferrerDate.snapshotDate) : null,
    pathSnapshotDate: latestPathDate ? isoDate(latestPathDate.snapshotDate) : null,
    syncJobs: syncJobs.map(mapJob),
    syncLogs: syncLogs.map((log) => ({
      id: log.id,
      level: log.level,
      message: log.message,
      createdAt: log.createdAt.toISOString(),
      installationLogin: log.installationId
        ? (installationById.get(log.installationId)?.accountLogin ?? null)
        : null,
    })),
    scheduledJob: scheduled ? mapJob(scheduled) : null,
    lastSyncedAt: lastSyncedAtMs ? new Date(lastSyncedAtMs).toISOString() : null,
  };
}

export interface RepositoryDetail {
  days: DashboardRange;
  repo: DashboardRepo;
  series: DailyPoint[];
  totals: {
    lifetime: {
      views: number;
      uniqueViews: number;
      clones: number;
      uniqueClones: number;
      days: number;
      since: string | null;
    };
    range: { views: number; uniqueViews: number; clones: number; uniqueClones: number };
    previous: { views: number; uniqueViews: number; clones: number; uniqueClones: number };
    growth: {
      views: GrowthResult;
      clones: GrowthResult;
    };
  };
  referrers: ReferrerEntry[];
  paths: PathEntry[];
  referrerSnapshotDate: string | null;
  pathSnapshotDate: string | null;
  logs: DashboardLog[];
}

export async function getRepositoryDetail(
  userId: string,
  owner: string,
  repoName: string,
  daysInput: string | number | null | undefined,
  now: Date = new Date(),
): Promise<RepositoryDetail | null> {
  const days = normalizeDays(daysInput);
  const today = new Date(`${isoDate(now)}T00:00:00.000Z`);
  const db = getDb();
  const { repos } = await loadUserRepos(db, userId);
  const match = repos.find(
    (repo) =>
      repo.owner.toLowerCase() === owner.toLowerCase() &&
      repo.name.toLowerCase() === repoName.toLowerCase(),
  );
  if (!match) return null;

  const context = await loadTrafficContext(db, [match], days, today);
  const repo = context.repoRows[0]!;
  const repoId = match.id;

  const [latestReferrerDate, latestPathDate, logs] = await Promise.all([
    db.referrerSnapshot.findFirst({
      where: { repositoryId: repoId },
      orderBy: { snapshotDate: "desc" },
      select: { snapshotDate: true },
    }),
    db.popularPathSnapshot.findFirst({
      where: { repositoryId: repoId },
      orderBy: { snapshotDate: "desc" },
      select: { snapshotDate: true },
    }),
    db.syncLog.findMany({
      where: { repositoryId: repoId },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: { id: true, level: true, message: true, createdAt: true, installationId: true },
    }),
  ]);

  const [referrerRows, pathRows] = await Promise.all([
    latestReferrerDate
      ? db.referrerSnapshot.findMany({
          where: { repositoryId: repoId, snapshotDate: latestReferrerDate.snapshotDate },
          orderBy: { count: "desc" },
          take: 10,
          select: { referrer: true, count: true, uniques: true },
        })
      : Promise.resolve([]),
    latestPathDate
      ? db.popularPathSnapshot.findMany({
          where: { repositoryId: repoId, snapshotDate: latestPathDate.snapshotDate },
          orderBy: { count: "desc" },
          take: 10,
          select: { path: true, title: true, count: true, uniques: true },
        })
      : Promise.resolve([]),
  ]);

  // Full daily history (last year) is used for accurate growth windows.
  const historyRows = await db.dailyTraffic.findMany({
    where: { repositoryId: repoId, date: { gte: addDays(today, -729), lte: today } },
    orderBy: { date: "asc" },
    select: { date: true, views: true, uniqueViews: true, clones: true, uniqueClones: true },
  });
  const history: DailyPoint[] = historyRows.map((row) => ({
    date: isoDate(row.date),
    views: row.views,
    uniqueViews: row.uniqueViews,
    clones: row.clones,
    uniqueClones: row.uniqueClones,
  }));

  const rangeStart = addDays(today, -(days - 1));
  const rangeSeries = fillSeries(
    history.filter((point) => point.date >= isoDate(rangeStart) && point.date <= isoDate(today)),
    rangeStart,
    today,
  );
  const prevEnd = addDays(rangeStart, -1);
  const prevStart = addDays(prevEnd, -(days - 1));
  const prevSum = sum(
    history.filter((point) => point.date >= isoDate(prevStart) && point.date <= isoDate(prevEnd)),
  );

  return {
    days,
    repo,
    series: rangeSeries,
    totals: {
      lifetime: {
        views: repo.lifetimeViews,
        uniqueViews: repo.lifetimeUniqueViews,
        clones: repo.lifetimeClones,
        uniqueClones: repo.lifetimeUniqueClones,
        days: repo.daysCollected,
        since: repo.since,
      },
      range: {
        views: repo.rangeViews,
        uniqueViews: repo.rangeUniqueViews,
        clones: repo.rangeClones,
        uniqueClones: repo.rangeUniqueClones,
      },
      previous: prevSum,
      growth: {
        views: computeGrowth(history, days, "views", isoDate(today)),
        clones: computeGrowth(history, days, "clones", isoDate(today)),
      },
    },
    referrers: referrerRows.map((row) => ({
      referrer: row.referrer,
      count: row.count,
      uniques: row.uniques,
    })),
    paths: pathRows.map((row) => ({
      path: row.path,
      title: row.title ?? "",
      count: row.count,
      uniques: row.uniques,
    })),
    referrerSnapshotDate: latestReferrerDate ? isoDate(latestReferrerDate.snapshotDate) : null,
    pathSnapshotDate: latestPathDate ? isoDate(latestPathDate.snapshotDate) : null,
    logs: logs.map((log) => ({
      id: log.id,
      level: log.level,
      message: log.message,
      createdAt: log.createdAt.toISOString(),
      installationLogin: null,
    })),
  };
}

export interface CsvRow {
  repository: string;
  date: string;
  views: number;
  uniqueViews: number;
  clones: number;
  uniqueClones: number;
}

export async function getExportRows(
  userId: string,
  daysInput: string | number | null | undefined,
  repoId?: string | null,
  now: Date = new Date(),
): Promise<CsvRow[]> {
  const days = normalizeDays(daysInput);
  const today = new Date(`${isoDate(now)}T00:00:00.000Z`);
  const start = addDays(today, -(days - 1));
  const db = getDb();
  const { repos } = await loadUserRepos(db, userId);
  const scoped = repos.filter((repo) => (repoId ? repo.id === repoId : true));
  if (scoped.length === 0) return [];
  const rows = await db.dailyTraffic.findMany({
    where: {
      repositoryId: { in: scoped.map((repo) => repo.id) },
      date: { gte: start, lte: today },
    },
    orderBy: [{ date: "asc" }],
    select: {
      repositoryId: true,
      date: true,
      views: true,
      uniqueViews: true,
      clones: true,
      uniqueClones: true,
    },
  });
  const names = new Map(scoped.map((repo) => [repo.id, repo.fullName]));
  return rows
    .map((row) => ({
      repository: names.get(row.repositoryId) ?? "unknown",
      date: isoDate(row.date),
      views: row.views,
      uniqueViews: row.uniqueViews,
      clones: row.clones,
      uniqueClones: row.uniqueClones,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.repository.localeCompare(b.repository));
}
