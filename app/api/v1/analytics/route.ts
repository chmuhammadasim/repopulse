import type { NextRequest } from "next/server";
import { can, getInstallationRole } from "@/lib/access";
import { addDays, isoDate } from "@/lib/format";
import { getDb } from "@/lib/db";
import { parseRepoParam, publicJson, requirePublicApiAuth } from "@/lib/public-api";
import { jsonError } from "@/lib/security/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requirePublicApiAuth(request);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const repoParam = parseRepoParam(url.searchParams.get("repo"));
  if (!repoParam) {
    return jsonError('Provide "repo" as owner/name', 400);
  }
  const daysRaw = url.searchParams.get("days");
  let days = 30;
  if (daysRaw !== null) {
    const parsed = Number(daysRaw);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 365) {
      return jsonError('"days" must be an integer between 1 and 365', 400);
    }
    days = parsed;
  }

  try {
    const db = getDb();
    const repo = await db.repository.findFirst({
      where: { fullName: { equals: repoParam.fullName, mode: "insensitive" } },
      select: {
        id: true,
        fullName: true,
        name: true,
        owner: true,
        description: true,
        stars: true,
        forks: true,
        isPrivate: true,
        isPublic: true,
        installationId: true,
        lastSyncedAt: true,
      },
    });
    if (!repo) return jsonError("Repository not found", 404);
    const role = await getInstallationRole(db, auth.userId, repo.installationId);
    if (!role) return jsonError("Repository not found", 404);
    if (!can(role, "read")) {
      return jsonError("You do not have analytics access for this repository", 403);
    }

    const now = new Date();
    const today = isoDate(now);
    const start = isoDate(addDays(new Date(`${today}T00:00:00.000Z`), -(days - 1)));
    const [daily, lifetime, latestReferrer, latestPath] = await Promise.all([
      db.dailyTraffic.findMany({
        where: {
          repositoryId: repo.id,
          date: {
            gte: new Date(`${start}T00:00:00.000Z`),
            lte: new Date(`${today}T00:00:00.000Z`),
          },
        },
        orderBy: { date: "asc" },
        select: { date: true, views: true, uniqueViews: true, clones: true, uniqueClones: true },
      }),
      db.dailyTraffic.aggregate({
        where: { repositoryId: repo.id },
        _sum: { views: true, uniqueViews: true, clones: true, uniqueClones: true },
      }),
      db.referrerSnapshot.findFirst({
        where: { repositoryId: repo.id },
        orderBy: { snapshotDate: "desc" },
        select: { snapshotDate: true },
      }),
      db.popularPathSnapshot.findFirst({
        where: { repositoryId: repo.id },
        orderBy: { snapshotDate: "desc" },
        select: { snapshotDate: true },
      }),
    ]);
    const [referrers, paths] = await Promise.all([
      latestReferrer
        ? db.referrerSnapshot.findMany({
            where: { repositoryId: repo.id, snapshotDate: latestReferrer.snapshotDate },
            orderBy: { count: "desc" },
            take: 10,
            select: { referrer: true, count: true, uniques: true },
          })
        : Promise.resolve([]),
      latestPath
        ? db.popularPathSnapshot.findMany({
            where: { repositoryId: repo.id, snapshotDate: latestPath.snapshotDate },
            orderBy: { count: "desc" },
            take: 10,
            select: { path: true, title: true, count: true, uniques: true },
          })
        : Promise.resolve([]),
    ]);

    return publicJson(
      {
        repository: {
          id: repo.id,
          fullName: repo.fullName,
          name: repo.name,
          owner: repo.owner,
          description: repo.description,
          stars: repo.stars,
          forks: repo.forks,
          isPrivate: repo.isPrivate,
          isPublic: repo.isPublic,
          lastSyncedAt: repo.lastSyncedAt,
        },
        role,
        period: { days, from: start, to: today },
        lifetime: {
          views: lifetime._sum.views ?? 0,
          uniqueViews: lifetime._sum.uniqueViews ?? 0,
          clones: lifetime._sum.clones ?? 0,
          uniqueClones: lifetime._sum.uniqueClones ?? 0,
        },
        daily: daily.map((point) => ({
          date: point.date.toISOString().slice(0, 10),
          views: point.views,
          uniqueViews: point.uniqueViews,
          clones: point.clones,
          uniqueClones: point.uniqueClones,
        })),
        referrers: {
          date: latestReferrer?.snapshotDate.toISOString().slice(0, 10) ?? null,
          items: referrers,
        },
        paths: {
          date: latestPath?.snapshotDate.toISOString().slice(0, 10) ?? null,
          items: paths,
        },
      },
      { version: "v1", generatedAt: new Date().toISOString() },
    );
  } catch {
    return jsonError("Could not load analytics", 500);
  }
}
