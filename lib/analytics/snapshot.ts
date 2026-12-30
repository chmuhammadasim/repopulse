import type { Prisma, PrismaClient } from "@prisma/client";
import { getDb, isDatabaseConfigured } from "@/lib/db";
import { isoDate } from "@/lib/format";
import { parseSnapshotPayload } from "@/lib/analytics/aggregate";
import type { DailyPoint, PublicSnapshotPayload, RepoAnalytics } from "@/lib/analytics/types";

export const SNAPSHOT_KIND = "analytics";
export const SNAPSHOT_WINDOW_DAYS = 365;

type DbLike = PrismaClient;

/**
 * Rebuild the sanitized public payload for one repository from persisted data.
 * Returns false (and removes any existing snapshot) when the repository is not
 * explicitly opted in or is private.
 */
export async function refreshPublicSnapshot(
  repositoryId: string,
  db: DbLike = getDb(),
): Promise<boolean> {
  const repo = await db.repository.findUnique({ where: { id: repositoryId } });
  if (!repo) return false;

  if (!repo.isPublic || repo.isPrivate) {
    await db.publicMetricSnapshot.deleteMany({
      where: { repositoryId, kind: SNAPSHOT_KIND },
    });
    return false;
  }

  const [recent, totals, bounds, latestReferrerDate, latestPathDate] = await Promise.all([
    db.dailyTraffic.findMany({
      where: { repositoryId },
      orderBy: { date: "desc" },
      take: SNAPSHOT_WINDOW_DAYS,
      select: { date: true, views: true, uniqueViews: true, clones: true, uniqueClones: true },
    }),
    db.dailyTraffic.aggregate({
      where: { repositoryId },
      _sum: { views: true, uniqueViews: true, clones: true, uniqueClones: true },
      _count: { _all: true },
    }),
    db.dailyTraffic.aggregate({
      where: { repositoryId },
      _min: { date: true },
      _max: { date: true },
    }),
    db.referrerSnapshot.findFirst({
      where: { repositoryId },
      orderBy: { snapshotDate: "desc" },
      select: { snapshotDate: true },
    }),
    db.popularPathSnapshot.findFirst({
      where: { repositoryId },
      orderBy: { snapshotDate: "desc" },
      select: { snapshotDate: true },
    }),
  ]);

  const [referrerRows, pathRows] = await Promise.all([
    latestReferrerDate
      ? db.referrerSnapshot.findMany({
          where: { repositoryId, snapshotDate: latestReferrerDate.snapshotDate },
          orderBy: { count: "desc" },
          take: 10,
          select: { referrer: true, count: true, uniques: true },
        })
      : Promise.resolve([]),
    latestPathDate
      ? db.popularPathSnapshot.findMany({
          where: { repositoryId, snapshotDate: latestPathDate.snapshotDate },
          orderBy: { count: "desc" },
          take: 10,
          select: { path: true, title: true, count: true, uniques: true },
        })
      : Promise.resolve([]),
  ]);

  const daily: DailyPoint[] = recent
    .slice()
    .reverse()
    .map((point) => ({
      date: isoDate(point.date),
      views: point.views,
      uniqueViews: point.uniqueViews,
      clones: point.clones,
      uniqueClones: point.uniqueClones,
    }));

  const generatedAt = new Date().toISOString();
  const payload: PublicSnapshotPayload = {
    version: 1,
    owner: repo.owner,
    repo: repo.name,
    fullName: repo.fullName,
    stars: repo.stars,
    forks: repo.forks,
    watchers: repo.watchers,
    openIssues: repo.openIssues,
    language: repo.language,
    htmlUrl: repo.htmlUrl,
    description: repo.description,
    lifetime: {
      views: totals._sum.views ?? 0,
      uniqueViewsDailySum: totals._sum.uniqueViews ?? 0,
      clones: totals._sum.clones ?? 0,
      uniqueClonesDailySum: totals._sum.uniqueClones ?? 0,
      since: bounds._min.date ? isoDate(bounds._min.date) : null,
      lastDate: bounds._max.date ? isoDate(bounds._max.date) : null,
      daysCollected: totals._count._all,
      lastSyncAt: repo.lastSyncedAt?.toISOString() ?? generatedAt,
    },
    daily,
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
    generatedAt,
  };

  await db.publicMetricSnapshot.upsert({
    where: { repositoryId_kind: { repositoryId, kind: SNAPSHOT_KIND } },
    create: {
      repositoryId,
      kind: SNAPSHOT_KIND,
      payload: payload as unknown as Prisma.InputJsonValue,
    },
    update: {
      payload: payload as unknown as Prisma.InputJsonValue,
      generatedAt: new Date(generatedAt),
    },
  });

  return true;
}

/**
 * Read public, opted-in analytics for an owner (and optionally one repository).
 * This is the ONLY database access used by public README endpoints. It reads
 * sanitized snapshots — never raw traffic tables, tokens or private repos.
 */
export async function getPublicAnalytics(
  owner: string,
  repoName?: string,
): Promise<RepoAnalytics[]> {
  if (!isDatabaseConfigured()) return [];
  try {
    const db = getDb();
    const repos = await db.repository.findMany({
      where: {
        owner: { equals: owner, mode: "insensitive" },
        isPublic: true,
        isPrivate: false,
        ...(repoName ? { name: { equals: repoName, mode: "insensitive" } } : {}),
      },
      include: {
        publicSnapshots: { where: { kind: SNAPSHOT_KIND }, take: 1 },
      },
      orderBy: { name: "asc" },
    });

    const analytics: RepoAnalytics[] = [];
    for (const repo of repos) {
      const row = repo.publicSnapshots[0];
      if (!row) continue;
      const payload = parseSnapshotPayload(row.payload);
      if (!payload) continue;
      analytics.push({
        repositoryId: repo.id,
        owner: repo.owner,
        name: repo.name,
        fullName: repo.fullName,
        snapshot: payload,
      });
    }
    return analytics;
  } catch (error) {
    console.error(
      "[snapshot] public analytics lookup failed:",
      error instanceof Error ? error.name : "unknown error",
    );
    return [];
  }
}
