import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { processSyncQueue, syncAllInstallations, SyncLockError } from "@/lib/analytics/sync";
import { isDatabaseConfigured } from "@/lib/db";
import { env, isGitHubAppConfigured } from "@/lib/env";
import { GitHubAppNotConfiguredError } from "@/lib/github/app";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function json(body: Record<string, unknown>, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function constantTimeEquals(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function isAuthorized(request: NextRequest, secret: string): boolean {
  const headerSecret = request.headers.get("x-cron-secret");
  if (headerSecret && constantTimeEquals(headerSecret, secret)) return true;
  const authorization = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  return Boolean(match?.[1] && constantTimeEquals(match[1].trim(), secret));
}

async function runSync(request: NextRequest): Promise<NextResponse> {
  const secret = env.CRON_SECRET;
  if (!secret) {
    return json({ error: "Scheduler secret is not configured" }, 503);
  }
  if (!isAuthorized(request, secret)) {
    return json({ error: "Unauthorized" }, 401);
  }
  if (!isDatabaseConfigured()) {
    return json({ error: "Database is not configured" }, 503);
  }
  if (!isGitHubAppConfigured()) {
    return json({ error: "GitHub App is not configured" }, 503);
  }
  try {
    const report = await syncAllInstallations();
    const queue = await processSyncQueue();
    return json(
      { ok: report.status !== "FAILED", report, queue },
      report.status === "FAILED" ? 500 : 200,
    );
  } catch (error) {
    if (error instanceof SyncLockError) {
      return json({ error: "A sync job is already running", code: "sync_locked" }, 409);
    }
    if (error instanceof GitHubAppNotConfiguredError) {
      return json({ error: "GitHub App is not configured" }, 503);
    }
    console.error("[cron] sync failed:", error instanceof Error ? error.name : "unknown error");
    return json({ error: "Synchronization failed" }, 500);
  }
}

export async function POST(request: NextRequest) {
  return runSync(request);
}

/** Vercel Cron invokes scheduled paths with GET + Authorization: Bearer CRON_SECRET. */
export async function GET(request: NextRequest) {
  return runSync(request);
}
