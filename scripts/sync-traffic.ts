/**
 * Standalone traffic collector.
 *
 * Usage:
 *   npm run sync
 *   npm run sync -- --max-repos=25 --concurrency=4
 *
 * Reads .env.local then .env. Designed for GitHub Actions, cron, or containers.
 * Exits non-zero when the run fails so schedulers can alert.
 */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

import { getDb, isDatabaseConfigured } from "../lib/db";
import { isGitHubAppConfigured } from "../lib/env";

function parseArgs(argv: string[]): { maxRepos?: number; concurrency?: number; help: boolean } {
  const result: { maxRepos?: number; concurrency?: number; help: boolean } = { help: false };
  for (const arg of argv) {
    if (arg === "--help" || arg === "-h") result.help = true;
    const maxMatch = /^--max-repos=(\d+)$/.exec(arg);
    if (maxMatch) result.maxRepos = Number(maxMatch[1]);
    const concMatch = /^--concurrency=(\d+)$/.exec(arg);
    if (concMatch) result.concurrency = Number(concMatch[1]);
  }
  return result;
}

function printHelp() {
  console.log(`RepoPulse traffic collector

Usage: npm run sync -- [options]

Options:
  --max-repos=N     Maximum repositories to sync per installation this run (default 50)
  --concurrency=N   Parallel repository syncs per installation (default 3)
  -h, --help        Show this help

Required environment:
  DATABASE_URL, GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY, GITHUB_APP_SLUG
`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return 0;
  }
  if (!isDatabaseConfigured()) {
    console.error("DATABASE_URL is not configured. Copy .env.example to .env.local first.");
    return 1;
  }
  if (!isGitHubAppConfigured()) {
    console.error(
      "GitHub App is not configured. Set GITHUB_APP_ID, GITHUB_APP_SLUG and GITHUB_APP_PRIVATE_KEY.",
    );
    return 1;
  }

  const { processSyncQueue, syncAllInstallations, SyncLockError } =
    await import("../lib/analytics/sync");
  const started = Date.now();
  try {
    const report = await syncAllInstallations({
      maxRepos: args.maxRepos,
      concurrency: args.concurrency,
    });
    const queue = await processSyncQueue();
    console.log(
      `[sync] job ${report.jobId} finished with status ${report.status} in ${Math.round((Date.now() - started) / 1000)}s`,
    );
    for (const installation of report.installations) {
      console.log(
        `[sync] ${installation.accountLogin}: ${installation.reposSynced}/${installation.reposTotal} repositories synced, ${installation.reposFailed} failed, ${installation.reposSkipped} deferred${installation.error ? ` (${installation.error})` : ""}`,
      );
    }
    console.log(
      `[sync] totals: ${report.totals.repositoriesSynced} synced, ${report.totals.repositoriesFailed} failed, ${report.totals.repositoriesSkipped} deferred, ${report.totals.daysUpserted} daily points upserted`,
    );
    console.log(
      `[queue] ${queue.processed} due tasks processed: ${queue.succeeded} succeeded, ${queue.failed} failed (${queue.retrying} retrying, ${queue.deadLettered} dead-letter)`,
    );
    return report.status === "FAILED" ? 1 : 0;
  } catch (error) {
    if (error instanceof SyncLockError) {
      console.error("[sync] another sync job is already running; skipping this run.");
      return 2;
    }
    console.error(
      "[sync] failed:",
      error instanceof Error ? `${error.name}: ${error.message}` : "unknown error",
    );
    return 1;
  } finally {
    try {
      await getDb().$disconnect();
    } catch {
      // ignore disconnect issues
    }
  }
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    console.error("[sync] unexpected failure:", error instanceof Error ? error.name : "unknown");
    process.exitCode = 1;
  });
