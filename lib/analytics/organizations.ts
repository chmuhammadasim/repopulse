import type { PrismaClient } from "@prisma/client";
import {
  installationAccessWhere,
  normalizeRole,
  resolveRole,
  ROLE_RANK,
  type Role,
} from "@/lib/access";
import { getDb } from "@/lib/db";
import { addDays, isoDate } from "@/lib/format";

export interface OrganizationMember {
  id: string;
  userId: string;
  githubLogin: string | null;
  name: string | null;
  image: string | null;
  role: Role;
  createdAt: string;
}

export interface OrganizationRepo {
  id: string;
  name: string;
  fullName: string;
  stars: number;
  forks: number;
  isPublic: boolean;
  isPrivate: boolean;
  lastSyncedAt: string | null;
  lifetimeViews: number;
  lifetimeClones: number;
  last30Views: number;
  last30Clones: number;
}

export interface OrganizationQueueSummary {
  total: number;
  queued: number;
  running: number;
  retrying: number;
  succeeded: number;
  deadLetters: number;
  dueRetries: number;
}

export interface OrganizationDashboard {
  id: string;
  installationId: string;
  accountLogin: string;
  accountType: string;
  suspended: boolean;
  createdAt: string;
  role: Role;
  members: OrganizationMember[];
  memberCount: number;
  repoCount: number;
  publicRepoCount: number;
  repos: OrganizationRepo[];
  totals: {
    lifetimeViews: number;
    lifetimeUniqueViews: number;
    lifetimeClones: number;
    lifetimeUniqueClones: number;
    last30Views: number;
    last30UniqueViews: number;
    last30Clones: number;
    last30UniqueClones: number;
  };
  queue: OrganizationQueueSummary;
  lastSyncedAt: string | null;
}

export function summarizeQueue(
  tasks: Array<{ status: string; nextAttemptAt: Date }>,
  now: Date = new Date(),
): OrganizationQueueSummary {
  const summary: OrganizationQueueSummary = {
    total: tasks.length,
    queued: 0,
    running: 0,
    retrying: 0,
    succeeded: 0,
    deadLetters: 0,
    dueRetries: 0,
  };
  for (const task of tasks) {
    switch (task.status) {
      case "QUEUED":
        summary.queued += 1;
        if (task.nextAttemptAt <= now) summary.dueRetries += 1;
        break;
      case "RUNNING":
        summary.running += 1;
        break;
      case "RETRYING":
        summary.retrying += 1;
        if (task.nextAttemptAt <= now) summary.dueRetries += 1;
        break;
      case "SUCCEEDED":
        summary.succeeded += 1;
        break;
      case "DEAD_LETTER":
        summary.deadLetters += 1;
        break;
      default:
        break;
    }
  }
  return summary;
}

/**
 * Organization-scoped dashboards: only installations whose GitHub account is
 * an Organization and that the signed-in user owns or is a member of.
 */
export async function getOrganizationDashboards(
  userId: string,
  now: Date = new Date(),
  db: PrismaClient = getDb(),
): Promise<OrganizationDashboard[]> {
  const installations = await db.gitHubInstallation.findMany({
    where: { AND: [installationAccessWhere(userId), { accountType: "Organization" }] },
    include: {
      repositories: {
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          fullName: true,
          stars: true,
          forks: true,
          isPublic: true,
          isPrivate: true,
          lastSyncedAt: true,
        },
      },
      members: {
        include: { user: { select: { id: true, githubLogin: true, name: true, image: true } } },
        orderBy: { createdAt: "asc" },
      },
      syncTasks: { select: { status: true, nextAttemptAt: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  if (installations.length === 0) return [];

  const repoIds = installations.flatMap((installation) =>
    installation.repositories.map((repo) => repo.id),
  );
  const today = new Date(`${isoDate(now)}T00:00:00.000Z`);
  const start30 = addDays(today, -29);

  const [lifetimeGroups, recentGroups] = await Promise.all([
    repoIds.length > 0
      ? db.dailyTraffic.groupBy({
          by: ["repositoryId"],
          where: { repositoryId: { in: repoIds } },
          _sum: { views: true, uniqueViews: true, clones: true, uniqueClones: true },
        })
      : Promise.resolve([]),
    repoIds.length > 0
      ? db.dailyTraffic.groupBy({
          by: ["repositoryId"],
          where: { repositoryId: { in: repoIds }, date: { gte: start30, lte: today } },
          _sum: { views: true, uniqueViews: true, clones: true, uniqueClones: true },
        })
      : Promise.resolve([]),
  ]);
  const lifetimeByRepo = new Map(lifetimeGroups.map((group) => [group.repositoryId, group]));
  const recentByRepo = new Map(recentGroups.map((group) => [group.repositoryId, group]));

  return installations.map((installation) => {
    const repos: OrganizationRepo[] = installation.repositories.map((repo) => ({
      id: repo.id,
      name: repo.name,
      fullName: repo.fullName,
      stars: repo.stars,
      forks: repo.forks,
      isPublic: repo.isPublic,
      isPrivate: repo.isPrivate,
      lastSyncedAt: repo.lastSyncedAt ? repo.lastSyncedAt.toISOString() : null,
      lifetimeViews: lifetimeByRepo.get(repo.id)?._sum.views ?? 0,
      lifetimeClones: lifetimeByRepo.get(repo.id)?._sum.clones ?? 0,
      last30Views: recentByRepo.get(repo.id)?._sum.views ?? 0,
      last30Clones: recentByRepo.get(repo.id)?._sum.clones ?? 0,
    }));
    const sum = (key: "views" | "uniqueViews" | "clones" | "uniqueClones") =>
      repos.reduce((total, repo) => {
        const group = lifetimeByRepo.get(repo.id);
        return total + (group?._sum[key] ?? 0);
      }, 0);
    const sumRecent = (key: "views" | "uniqueViews" | "clones" | "uniqueClones") =>
      repos.reduce((total, repo) => {
        const group = recentByRepo.get(repo.id);
        return total + (group?._sum[key] ?? 0);
      }, 0);

    const members: OrganizationMember[] = installation.members
      .map((member) => ({
        id: member.id,
        userId: member.userId,
        githubLogin: member.user.githubLogin,
        name: member.user.name,
        image: member.user.image,
        role: normalizeRole(member.role),
        createdAt: member.createdAt.toISOString(),
      }))
      .sort(
        (a, b) => ROLE_RANK[b.role] - ROLE_RANK[a.role] || a.createdAt.localeCompare(b.createdAt),
      );
    const role = resolveRole({
      userId: installation.userId === userId ? userId : null,
      memberRole: installation.members.find((member) => member.userId === userId)?.role,
    });

    const lastSyncedMs = installation.repositories.reduce<number | null>((max, repo) => {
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
      role: role ?? "VIEWER",
      members,
      memberCount: members.length,
      repoCount: repos.length,
      publicRepoCount: repos.filter((repo) => repo.isPublic && !repo.isPrivate).length,
      repos: [...repos].sort(
        (a, b) => b.last30Views - a.last30Views || b.lifetimeViews - a.lifetimeViews,
      ),
      totals: {
        lifetimeViews: sum("views"),
        lifetimeUniqueViews: sum("uniqueViews"),
        lifetimeClones: sum("clones"),
        lifetimeUniqueClones: sum("uniqueClones"),
        last30Views: sumRecent("views"),
        last30UniqueViews: sumRecent("uniqueViews"),
        last30Clones: sumRecent("clones"),
        last30UniqueClones: sumRecent("uniqueClones"),
      },
      queue: summarizeQueue(installation.syncTasks, now),
      lastSyncedAt: lastSyncedMs ? new Date(lastSyncedMs).toISOString() : null,
    };
  });
}
