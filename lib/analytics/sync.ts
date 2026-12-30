import {
  Prisma,
  type PrismaClient,
  type Repository,
  type GitHubInstallation,
  type SyncJob,
} from "@prisma/client";
import { getDb, isDatabaseConfigured } from "@/lib/db";
import { isGitHubAppConfigured, getPositiveInt } from "@/lib/env";
import {
  fetchInstallationRepo,
  fetchPopularPaths,
  fetchTrafficClones,
  fetchTrafficReferrers,
  fetchTrafficViews,
  GitHubAppNotConfiguredError,
} from "@/lib/github/app";
import { discoverInstallationRepos } from "@/lib/github/discovery";
import { archiveRepositorySnapshot } from "@/lib/archive/s3";
import { failureTransition } from "@/lib/analytics/queue";
import { GitHubApiError } from "@/lib/github/rest";
import type {
  GitHubRepo,
  TrafficClonesResponse,
  TrafficPath,
  TrafficReferrer,
  TrafficViewsResponse,
} from "@/lib/github/types";
import { isoDate } from "@/lib/format";
import { refreshPublicSnapshot } from "@/lib/analytics/snapshot";
import type { DailyPoint } from "@/lib/analytics/types";

const LOCK_TIMEOUT_MS = 30 * 60 * 1000;

export class SyncLockError extends Error {
  constructor() {
    super("A synchronization job is already running");
    this.name = "SyncLockError";
  }
}

export interface RepositorySyncResult {
  repositoryId: string;
  fullName: string;
  ok: boolean;
  daysUpserted: number;
  referrers: number;
  paths: number;
  publicSnapshot: boolean;
  archived: boolean;
  archiveKey?: string;
  error?: string;
}

export interface QueueReport {
  jobId: string;
  processed: number;
  succeeded: number;
  failed: number;
  retrying: number;
  deadLettered: number;
  skipped: number;
  errors: Array<{ repositoryId: string; fullName: string; error: string; deadLetter: boolean }>;
  startedAt: string;
  finishedAt: string;
}

export interface InstallationSyncResult {
  installationId: string;
  accountLogin: string;
  ok: boolean;
  reposTotal: number;
  reposSynced: number;
  reposFailed: number;
  reposSkipped: number;
  daysUpserted: number;
  error?: string;
}

export interface SyncReport {
  jobId: string;
  jobType: string;
  status: "SUCCESS" | "PARTIAL" | "FAILED";
  installations: InstallationSyncResult[];
  totals: {
    repositoriesSynced: number;
    repositoriesFailed: number;
    repositoriesSkipped: number;
    daysUpserted: number;
  };
  startedAt: string;
  finishedAt: string;
}

interface SyncTotals {
  repositoriesSynced: number;
  repositoriesFailed: number;
  repositoriesSkipped: number;
  daysUpserted: number;
}

function safeError(error: unknown): string {
  if (error instanceof GitHubApiError) return `${error.name} (status ${error.status})`;
  if (error instanceof Error) return `${error.name}: ${error.message}`.slice(0, 300);
  return "Unknown error";
}

function toInt(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(0, Math.trunc(num)) : 0;
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/** Merge GitHub's daily views and clones payloads into one point per UTC date. */
export function mergeTrafficSeries(
  views: Pick<TrafficViewsResponse, "views">,
  clones: Pick<TrafficClonesResponse, "clones">,
): DailyPoint[] {
  const map = new Map<string, DailyPoint>();
  const ensure = (date: string): DailyPoint => {
    let point = map.get(date);
    if (!point) {
      point = { date, views: 0, uniqueViews: 0, clones: 0, uniqueClones: 0 };
      map.set(date, point);
    }
    return point;
  };
  for (const item of views.views ?? []) {
    const date = String(item.timestamp ?? "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const point = ensure(date);
    // GitHub returns one bucket per day; sum defensively if duplicated.
    point.views += toInt(item.count);
    point.uniqueViews += toInt(item.uniques);
  }
  for (const item of clones.clones ?? []) {
    const date = String(item.timestamp ?? "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const point = ensure(date);
    point.clones += toInt(item.count);
    point.uniqueClones += toInt(item.uniques);
  }
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function dedupeReferrers(referrers: TrafficReferrer[]): TrafficReferrer[] {
  const map = new Map<string, TrafficReferrer>();
  for (const item of referrers) {
    const referrer = String(item.referrer ?? "")
      .trim()
      .slice(0, 255);
    if (!referrer) continue;
    const existing = map.get(referrer.toLowerCase());
    if (existing) {
      existing.count += toInt(item.count);
      existing.uniques += toInt(item.uniques);
    } else {
      map.set(referrer.toLowerCase(), {
        referrer,
        count: toInt(item.count),
        uniques: toInt(item.uniques),
      });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);
}

export function dedupePaths(paths: TrafficPath[]): TrafficPath[] {
  const map = new Map<string, TrafficPath>();
  for (const item of paths) {
    const path = String(item.path ?? "")
      .trim()
      .slice(0, 512);
    if (!path) continue;
    const title = String(item.title ?? "")
      .trim()
      .slice(0, 512);
    const existing = map.get(path);
    if (existing) {
      existing.count += toInt(item.count);
      existing.uniques += toInt(item.uniques);
    } else {
      map.set(path, { path, title, count: toInt(item.count), uniques: toInt(item.uniques) });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);
}

export async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const runners = Array.from(
    { length: Math.max(1, Math.min(concurrency, items.length)) },
    async () => {
      while (cursor < items.length) {
        const index = cursor;
        cursor += 1;
        results[index] = await worker(items[index]!, index);
      }
    },
  );
  await Promise.all(runners);
  return results;
}

async function writeLog(
  db: PrismaClient,
  entry: {
    jobId?: string | null;
    installationId?: string | null;
    repositoryId?: string | null;
    level: "info" | "warn" | "error";
    message: string;
    context?: Record<string, unknown>;
  },
): Promise<void> {
  try {
    await db.syncLog.create({
      data: {
        jobId: entry.jobId ?? null,
        installationId: entry.installationId ?? null,
        repositoryId: entry.repositoryId ?? null,
        level: entry.level,
        message: entry.message.slice(0, 1000),
        context: (entry.context ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  } catch {
    // Logging must never fail a sync run.
  }
}

// ---------------------------------------------------------------------------
// Locking and job bookkeeping
// ---------------------------------------------------------------------------

async function acquireJob(
  db: PrismaClient,
  jobType: string,
  lockKey: string,
  installationId: string | null,
): Promise<SyncJob> {
  const staleBefore = new Date(Date.now() - LOCK_TIMEOUT_MS);
  await db.syncJob.updateMany({
    where: { status: "RUNNING", startedAt: { lt: staleBefore } },
    data: {
      status: "FAILED",
      finishedAt: new Date(),
      lockKey: null,
      error: "Lock expired after 30 minutes without finishing",
    },
  });
  try {
    return await db.syncJob.create({
      data: { jobType, status: "RUNNING", lockKey, installationId },
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new SyncLockError();
    throw error;
  }
}

async function runExclusive<
  T extends { installations: InstallationSyncResult[]; totals: SyncTotals },
>(
  jobType: string,
  lockKey: string,
  installationId: string | null,
  work: (job: SyncJob, db: PrismaClient) => Promise<T>,
): Promise<SyncReport> {
  const db = getDb();
  const job = await acquireJob(db, jobType, lockKey, installationId);
  const startedAt = job.startedAt.toISOString();
  try {
    const result = await work(job, db);
    const hasFailures = result.installations.some((item) => !item.ok || item.reposFailed > 0);
    const anySuccess = result.installations.some((item) => item.ok);
    let status: SyncReport["status"] = "SUCCESS";
    if (hasFailures) {
      status = result.installations.length > 0 && !anySuccess ? "FAILED" : "PARTIAL";
    }
    await db.syncJob.update({
      where: { id: job.id },
      data: {
        status,
        finishedAt: new Date(),
        lockKey: null,
        stats: {
          totals: result.totals,
          installations: result.installations,
        } as unknown as Prisma.InputJsonValue,
        error: hasFailures
          ? result.installations
              .filter((item) => !item.ok || item.reposFailed > 0)
              .map(
                (item) =>
                  `${item.accountLogin}: ${item.error ?? `${item.reposFailed} repositories failed`}`,
              )
              .join("; ")
              .slice(0, 500)
          : null,
      },
    });
    return {
      jobId: job.id,
      jobType,
      status,
      installations: result.installations,
      totals: result.totals,
      startedAt,
      finishedAt: new Date().toISOString(),
    };
  } catch (error) {
    const message = safeError(error);
    await db.syncJob
      .update({
        where: { id: job.id },
        data: { status: "FAILED", finishedAt: new Date(), lockKey: null, error: message },
      })
      .catch(() => undefined);
    await writeLog(db, { jobId: job.id, level: "error", message: `Sync job failed: ${message}` });
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Repository discovery and synchronization
// ---------------------------------------------------------------------------

function repoMetadataData(gh: GitHubRepo) {
  return {
    owner: gh.owner?.login ?? gh.full_name.split("/")[0] ?? "",
    name: gh.name,
    fullName: gh.full_name,
    description: gh.description ?? null,
    htmlUrl: gh.html_url ?? null,
    homepage: gh.homepage ?? null,
    language: gh.language ?? null,
    defaultBranch: gh.default_branch ?? null,
    stars: toInt(gh.stargazers_count),
    forks: toInt(gh.forks_count),
    watchers: toInt(gh.subscribers_count ?? 0),
    openIssues: toInt(gh.open_issues_count),
    isPrivate: Boolean(gh.private),
    pushedAt: gh.pushed_at ? new Date(gh.pushed_at) : null,
    githubCreatedAt: gh.created_at ? new Date(gh.created_at) : null,
  };
}

async function discoverRepositories(
  db: PrismaClient,
  installation: GitHubInstallation,
  jobId: string | null,
): Promise<GitHubRepo[]> {
  const discovery = await discoverInstallationRepos(
    installation.installationId,
    installation.accountLogin,
    installation.accountType,
  );
  const ghRepos = discovery.repos;
  const keepIds: bigint[] = [];
  for (const gh of ghRepos) {
    keepIds.push(BigInt(gh.id));
    const data = repoMetadataData(gh);
    await db.repository.upsert({
      where: { githubId: BigInt(gh.id) },
      create: {
        githubId: BigInt(gh.id),
        installationId: installation.id,
        ...data,
        isPublic: false,
      },
      update: {
        installationId: installation.id,
        ...data,
        // Private repositories can never carry public analytics.
        ...(gh.private ? { isPublic: false } : {}),
      },
    });
  }
  // Repositories removed from the installation lose access immediately.
  await db.repository.deleteMany({
    where: {
      installationId: installation.id,
      ...(keepIds.length > 0 ? { githubId: { notIn: keepIds } } : {}),
    },
  });
  // Ensure no stale public snapshots exist for private repositories.
  await db.publicMetricSnapshot.deleteMany({
    where: { repository: { installationId: installation.id, isPrivate: true } },
  });
  await writeLog(db, {
    jobId,
    installationId: installation.id,
    level: "info",
    message: `Discovered ${ghRepos.length} repositories via ${discovery.source}`,
    context: { source: discovery.source },
  });
  return ghRepos;
}

async function syncRepository(
  db: PrismaClient,
  installation: GitHubInstallation,
  repo: Repository,
  jobId: string,
  now: Date,
): Promise<RepositorySyncResult> {
  try {
    const [details, views, clones, referrersRaw, pathsRaw] = await Promise.all([
      fetchInstallationRepo(installation.installationId, repo.owner, repo.name),
      fetchTrafficViews(installation.installationId, repo.owner, repo.name),
      fetchTrafficClones(installation.installationId, repo.owner, repo.name),
      fetchTrafficReferrers(installation.installationId, repo.owner, repo.name),
      fetchPopularPaths(installation.installationId, repo.owner, repo.name),
    ]);
    const points = mergeTrafficSeries(views, clones);
    const referrers = dedupeReferrers(referrersRaw);
    const paths = dedupePaths(pathsRaw);
    const meta = repoMetadataData(details);
    const snapshotDate = new Date(`${isoDate(now)}T00:00:00.000Z`);

    await db.$transaction(
      async (tx) => {
        for (const point of points) {
          const date = new Date(`${point.date}T00:00:00.000Z`);
          await tx.dailyTraffic.upsert({
            where: { repositoryId_date: { repositoryId: repo.id, date } },
            create: {
              repositoryId: repo.id,
              date,
              views: point.views,
              uniqueViews: point.uniqueViews,
              clones: point.clones,
              uniqueClones: point.uniqueClones,
            },
            update: {
              views: point.views,
              uniqueViews: point.uniqueViews,
              clones: point.clones,
              uniqueClones: point.uniqueClones,
            },
          });
        }
        await tx.repository.update({
          where: { id: repo.id },
          data: {
            ...meta,
            ...(details.private ? { isPublic: false } : {}),
            lastSyncedAt: now,
          },
        });
        // Snapshots are replaced atomically for today's date (idempotent).
        await tx.referrerSnapshot.deleteMany({
          where: { repositoryId: repo.id, snapshotDate },
        });
        if (referrers.length > 0) {
          await tx.referrerSnapshot.createMany({
            data: referrers.map((item) => ({
              repositoryId: repo.id,
              snapshotDate,
              referrer: item.referrer,
              count: toInt(item.count),
              uniques: toInt(item.uniques),
            })),
          });
        }
        await tx.popularPathSnapshot.deleteMany({
          where: { repositoryId: repo.id, snapshotDate },
        });
        if (paths.length > 0) {
          await tx.popularPathSnapshot.createMany({
            data: paths.map((item) => ({
              repositoryId: repo.id,
              snapshotDate,
              path: item.path,
              title: item.title || null,
              count: toInt(item.count),
              uniques: toInt(item.uniques),
            })),
          });
        }
      },
      { timeout: 25_000, maxWait: 10_000 },
    );

    const snapshotPublic = repo.isPublic && !details.private && !meta.isPrivate;
    const refreshed = await refreshPublicSnapshot(repo.id, db).catch(() => false);
    const archive = await archiveRepositorySnapshot(
      {
        repository: {
          fullName: repo.fullName,
          name: repo.name,
          owner: meta.owner,
          private: meta.isPrivate,
          stars: meta.stars,
          forks: meta.forks,
          language: meta.language,
        },
        syncedAt: now.toISOString(),
        traffic: points,
        referrers: referrers.map((item) => ({
          referrer: item.referrer,
          count: toInt(item.count),
          uniques: toInt(item.uniques),
        })),
        paths: paths.map((item) => ({
          path: item.path,
          title: item.title,
          count: toInt(item.count),
          uniques: toInt(item.uniques),
        })),
      },
      { now },
    );

    await writeLog(db, {
      jobId,
      installationId: installation.id,
      repositoryId: repo.id,
      level: "info",
      message: `Synced ${repo.fullName}: ${points.length} daily points`,
      context: {
        days: points.length,
        referrers: referrers.length,
        paths: paths.length,
        archived: archive.archived,
      },
    });
    return {
      repositoryId: repo.id,
      fullName: repo.fullName,
      ok: true,
      daysUpserted: points.length,
      referrers: referrers.length,
      paths: paths.length,
      publicSnapshot: snapshotPublic && refreshed,
      archived: archive.archived,
      ...(archive.key ? { archiveKey: archive.key } : {}),
    };
  } catch (error) {
    const message = safeError(error);
    await writeLog(db, {
      jobId,
      installationId: installation.id,
      repositoryId: repo.id,
      level: "error",
      message: `Failed to sync ${repo.fullName}: ${message}`,
    });
    return {
      repositoryId: repo.id,
      fullName: repo.fullName,
      ok: false,
      daysUpserted: 0,
      referrers: 0,
      paths: 0,
      publicSnapshot: false,
      archived: false,
      error: message,
    };
  }
}

// ---------------------------------------------------------------------------
// Per-repository queue bookkeeping
// ---------------------------------------------------------------------------

async function recordTaskResult(
  db: PrismaClient,
  entry: {
    installationId: string;
    repositoryId: string;
    jobId: string | null;
    result: RepositorySyncResult;
    now: Date;
    maxAttempts: number;
  },
): Promise<void> {
  try {
    const existing = await db.syncTask.findUnique({
      where: { repositoryId: entry.repositoryId },
    });
    const previousAttempts = existing?.attempts ?? 0;
    if (entry.result.ok) {
      await db.syncTask.upsert({
        where: { repositoryId: entry.repositoryId },
        create: {
          installationId: entry.installationId,
          repositoryId: entry.repositoryId,
          jobId: entry.jobId,
          status: "SUCCEEDED",
          attempts: 1,
          maxAttempts: entry.maxAttempts,
          nextAttemptAt: entry.now,
          startedAt: entry.now,
          finishedAt: entry.now,
        },
        update: {
          installationId: entry.installationId,
          jobId: entry.jobId,
          status: "SUCCEEDED",
          attempts: previousAttempts + 1,
          maxAttempts: entry.maxAttempts,
          lastError: null,
          nextAttemptAt: entry.now,
          startedAt: entry.now,
          finishedAt: entry.now,
        },
      });
      return;
    }
    const transition = failureTransition(
      previousAttempts,
      entry.maxAttempts,
      entry.result.error ?? "Sync failed",
      entry.now,
    );
    const data = {
      installationId: entry.installationId,
      jobId: entry.jobId,
      status: transition.status,
      attempts: transition.attempts,
      maxAttempts: entry.maxAttempts,
      nextAttemptAt: transition.nextAttemptAt,
      lastError: transition.lastError,
      startedAt: entry.now,
      finishedAt: entry.now,
    };
    await db.syncTask.upsert({
      where: { repositoryId: entry.repositoryId },
      create: { repositoryId: entry.repositoryId, ...data },
      update: data,
    });
  } catch (error) {
    console.warn(
      "[sync] failed to record queue task:",
      error instanceof Error ? error.name : "unknown",
    );
  }
}

async function syncInstallationInternal(
  db: PrismaClient,
  installation: GitHubInstallation,
  jobId: string,
  options: { maxRepos: number; concurrency: number; now: Date; maxAttempts: number },
): Promise<InstallationSyncResult> {
  const base: InstallationSyncResult = {
    installationId: String(installation.installationId),
    accountLogin: installation.accountLogin,
    ok: false,
    reposTotal: 0,
    reposSynced: 0,
    reposFailed: 0,
    reposSkipped: 0,
    daysUpserted: 0,
  };
  if (installation.suspendedAt) {
    return { ...base, error: "Installation is suspended" };
  }
  try {
    const ghRepos = await discoverRepositories(db, installation, jobId);
    const allRepos = await db.repository.findMany({ where: { installationId: installation.id } });
    const tasks = await db.syncTask.findMany({ where: { installationId: installation.id } });
    const taskByRepo = new Map(tasks.map((task) => [task.repositoryId, task]));
    const dueRetries: Repository[] = [];
    const freshRepos: Repository[] = [];
    for (const repo of allRepos) {
      const task = taskByRepo.get(repo.id);
      if (task?.status === "DEAD_LETTER" || task?.status === "RUNNING") continue;
      if (task && (task.status === "QUEUED" || task.status === "RETRYING")) {
        if (task.nextAttemptAt.getTime() <= options.now.getTime()) dueRetries.push(repo);
        continue;
      }
      freshRepos.push(repo);
    }
    // Due retries are attempted first; remaining repositories are prioritized
    // least-recently-synced first (never-synced ones before everything else).
    dueRetries.sort(
      (a, b) =>
        taskByRepo.get(a.id)!.nextAttemptAt.getTime() -
          taskByRepo.get(b.id)!.nextAttemptAt.getTime() || a.name.localeCompare(b.name),
    );
    freshRepos.sort((a, b) => {
      const aTime = a.lastSyncedAt?.getTime() ?? -1;
      const bTime = b.lastSyncedAt?.getTime() ?? -1;
      return aTime - bTime || a.name.localeCompare(b.name);
    });
    const ordered = [...dueRetries, ...freshRepos];
    const batch = ordered.slice(0, options.maxRepos);
    const selectedIds = new Set(batch.map((repo) => repo.id));
    const deferredFresh = freshRepos.filter((repo) => !selectedIds.has(repo.id));
    if (deferredFresh.length > 0) {
      await db.syncTask
        .createMany({
          data: deferredFresh.map((repo) => ({
            installationId: installation.id,
            repositoryId: repo.id,
            status: "QUEUED",
            attempts: 0,
            maxAttempts: options.maxAttempts,
            nextAttemptAt: options.now,
          })),
          skipDuplicates: true,
        })
        .catch(() => undefined);
    }
    const skipped = Math.max(0, allRepos.length - batch.length);

    const results = await mapWithConcurrency(batch, options.concurrency, async (repo) => {
      const result = await syncRepository(db, installation, repo, jobId, options.now);
      await recordTaskResult(db, {
        installationId: installation.id,
        repositoryId: repo.id,
        jobId,
        result,
        now: options.now,
        maxAttempts: options.maxAttempts,
      });
      return result;
    });
    const synced = results.filter((item) => item.ok);
    const failed = results.filter((item) => !item.ok);
    const totals: InstallationSyncResult = {
      ...base,
      ok: failed.length === 0 || synced.length > 0,
      reposTotal: ghRepos.length,
      reposSynced: synced.length,
      reposFailed: failed.length,
      reposSkipped: skipped,
      daysUpserted: synced.reduce((sum, item) => sum + item.daysUpserted, 0),
      ...(failed.length > 0
        ? {
            error: `${failed.length} repositories failed: ${failed
              .slice(0, 3)
              .map((item) => item.fullName)
              .join(", ")}`,
          }
        : {}),
    };
    await writeLog(db, {
      jobId,
      installationId: installation.id,
      level: failed.length > 0 ? "warn" : "info",
      message: `Installation ${installation.accountLogin}: ${totals.reposSynced} synced, ${totals.reposFailed} failed, ${totals.reposSkipped} deferred`,
    });
    return totals;
  } catch (error) {
    const message = safeError(error);
    await writeLog(db, {
      jobId,
      installationId: installation.id,
      level: "error",
      message: `Installation ${installation.accountLogin} failed: ${message}`,
    });
    return { ...base, error: message };
  }
}

function summarize(installations: InstallationSyncResult[]): SyncTotals {
  return installations.reduce<SyncTotals>(
    (acc, item) => ({
      repositoriesSynced: acc.repositoriesSynced + item.reposSynced,
      repositoriesFailed: acc.repositoriesFailed + item.reposFailed,
      repositoriesSkipped: acc.repositoriesSkipped + item.reposSkipped,
      daysUpserted: acc.daysUpserted + item.daysUpserted,
    }),
    { repositoriesSynced: 0, repositoriesFailed: 0, repositoriesSkipped: 0, daysUpserted: 0 },
  );
}

// ---------------------------------------------------------------------------
// Public entry points
// ---------------------------------------------------------------------------

function syncSettings(overrides: { maxRepos?: number; concurrency?: number } = {}) {
  return {
    maxRepos: overrides.maxRepos ?? getPositiveInt("SYNC_MAX_REPOS_PER_RUN", 50, 1, 500),
    concurrency: overrides.concurrency ?? getPositiveInt("SYNC_CONCURRENCY", 3, 1, 10),
    maxAttempts: getPositiveInt("SYNC_MAX_ATTEMPTS", 3, 1, 10),
    now: new Date(),
  };
}

/** Sync every active installation under one global lock (cron / CLI). */
export async function syncAllInstallations(
  overrides: { maxRepos?: number; concurrency?: number } = {},
): Promise<SyncReport> {
  if (!isDatabaseConfigured()) throw new Error("Database is not configured");
  if (!isGitHubAppConfigured()) throw new GitHubAppNotConfiguredError();
  const settings = syncSettings(overrides);
  return runExclusive("scheduled-sync", "sync:all", null, async (job, db) => {
    const installations = await db.gitHubInstallation.findMany({
      where: { suspendedAt: null },
      orderBy: { createdAt: "asc" },
    });
    const results: InstallationSyncResult[] = [];
    for (const installation of installations) {
      results.push(await syncInstallationInternal(db, installation, job.id, settings));
    }
    if (installations.length === 0) {
      await writeLog(db, {
        jobId: job.id,
        level: "info",
        message: "No active GitHub App installations to sync",
      });
    }
    return { installations: results, totals: summarize(results) };
  });
}

/** Manually sync one installation by its internal database id (dashboard). */
export async function syncInstallationByRecordId(
  installationRecordId: string,
  overrides: { maxRepos?: number; concurrency?: number } = {},
): Promise<SyncReport> {
  if (!isDatabaseConfigured()) throw new Error("Database is not configured");
  if (!isGitHubAppConfigured()) throw new GitHubAppNotConfiguredError();
  const db = getDb();
  const installation = await db.gitHubInstallation.findUnique({
    where: { id: installationRecordId },
  });
  if (!installation) throw new Error("Installation not found");
  if (installation.suspendedAt) throw new Error("Installation is suspended");
  const settings = syncSettings(overrides);
  return runExclusive(
    "manual-sync",
    `installation:${installation.id}`,
    installation.id,
    async (job, tx) => {
      const result = await syncInstallationInternal(tx, installation, job.id, settings);
      return { installations: [result], totals: summarize([result]) };
    },
  );
}

/**
 * Process due per-repository queue tasks (new, retrying or manually requeued).
 * Failed tasks are rescheduled with exponential backoff until they reach
 * SYNC_MAX_ATTEMPTS and become DEAD_LETTER. Dead-letter tasks are never picked
 * up automatically; they must be requeued explicitly.
 */
export async function processSyncQueue(
  options: { maxTasks?: number; now?: Date } = {},
): Promise<QueueReport> {
  if (!isDatabaseConfigured()) throw new Error("Database is not configured");
  if (!isGitHubAppConfigured()) throw new GitHubAppNotConfiguredError();
  const db = getDb();
  const maxTasks = options.maxTasks ?? getPositiveInt("SYNC_QUEUE_BATCH", 25, 1, 200);
  const maxAttempts = getPositiveInt("SYNC_MAX_ATTEMPTS", 3, 1, 10);
  const now = options.now ?? new Date();
  const job = await acquireJob(db, "queue-sync", "sync:queue", null);
  const startedAt = job.startedAt.toISOString();
  try {
    const due = await db.syncTask.findMany({
      where: { status: { in: ["QUEUED", "RETRYING"] }, nextAttemptAt: { lte: now } },
      include: { repository: { include: { installation: true } } },
      orderBy: [{ nextAttemptAt: "asc" }, { updatedAt: "asc" }],
      take: maxTasks,
    });
    let succeeded = 0;
    let failed = 0;
    let retrying = 0;
    let deadLettered = 0;
    let skipped = 0;
    const errors: QueueReport["errors"] = [];
    for (const task of due) {
      const repo = task.repository;
      const installation = repo?.installation;
      if (!repo || !installation || installation.suspendedAt) {
        skipped += 1;
        continue;
      }
      const result = await syncRepository(db, installation, repo, job.id, now);
      await recordTaskResult(db, {
        installationId: installation.id,
        repositoryId: repo.id,
        jobId: job.id,
        result,
        now: new Date(),
        maxAttempts,
      });
      if (result.ok) {
        succeeded += 1;
        continue;
      }
      failed += 1;
      const latest = await db.syncTask
        .findUnique({ where: { repositoryId: repo.id }, select: { status: true } })
        .catch(() => null);
      const deadLetter = latest?.status === "DEAD_LETTER";
      if (deadLetter) deadLettered += 1;
      else retrying += 1;
      errors.push({
        repositoryId: repo.id,
        fullName: repo.fullName,
        error: result.error ?? "Sync failed",
        deadLetter,
      });
    }
    const processed = succeeded + failed;
    const status: SyncReport["status"] =
      failed === 0 ? "SUCCESS" : succeeded > 0 ? "PARTIAL" : "FAILED";
    await db.syncJob.update({
      where: { id: job.id },
      data: {
        status,
        finishedAt: new Date(),
        lockKey: null,
        stats: {
          processed,
          succeeded,
          failed,
          retrying,
          deadLettered,
          skipped,
        } as unknown as Prisma.InputJsonValue,
        error: failed > 0 ? `${failed} queued repositories failed` : null,
      },
    });
    return {
      jobId: job.id,
      processed,
      succeeded,
      failed,
      retrying,
      deadLettered,
      skipped,
      errors,
      startedAt,
      finishedAt: new Date().toISOString(),
    };
  } catch (error) {
    const message = safeError(error);
    await db.syncJob
      .update({
        where: { id: job.id },
        data: { status: "FAILED", finishedAt: new Date(), lockKey: null, error: message },
      })
      .catch(() => undefined);
    await writeLog(db, { jobId: job.id, level: "error", message: `Queue sync failed: ${message}` });
    throw error;
  }
}

/**
 * Discover (or refresh) repositories for an installation without fetching
 * traffic. Used by the post-install setup callback so the dashboard has data
 * immediately; traffic sync then runs via cron or the "Sync now" button.
 */
export async function refreshInstallationRepositories(
  installationRecordId: string,
): Promise<number> {
  const db = getDb();
  const installation = await db.gitHubInstallation.findUnique({
    where: { id: installationRecordId },
  });
  if (!installation) return 0;
  const repos = await discoverRepositories(db, installation, null);
  return repos.length;
}

export { safeError };
