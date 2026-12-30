import type { NextRequest } from "next/server";
import { syncInstallationByRecordId, SyncLockError } from "@/lib/analytics/sync";
import { can, getInstallationRole } from "@/lib/access";
import { requireApiUser } from "@/lib/api-auth";
import { getDb } from "@/lib/db";
import { GitHubAppNotConfiguredError } from "@/lib/github/app";
import { jsonError, jsonOk, requireSameOriginJson } from "@/lib/security/http";
import { rateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Manual "Sync now" trigger for one installation owned by the signed-in user. */
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const sameOrigin = requireSameOriginJson(request);
  if (sameOrigin) return sameOrigin;
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;

  const limited = await rateLimit("api:sync", authz.userId, { limit: 6, windowMs: 60_000 });
  if (!limited.allowed) {
    return jsonError("Too many sync requests. Please wait a moment and try again.", 429, {
      "Retry-After": String(limited.retryAfterSeconds),
    });
  }

  const { id } = await context.params;
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return jsonError("Installation not found", 404);

  try {
    const db = getDb();
    const installation = await db.gitHubInstallation.findUnique({
      where: { id },
      select: { id: true, suspendedAt: true },
    });
    if (!installation) return jsonError("Installation not found", 404);
    const role = await getInstallationRole(db, authz.userId, installation.id);
    if (!role) return jsonError("Installation not found", 404);
    if (!can(role, "sync")) {
      return jsonError("Viewer access cannot trigger a sync", 403);
    }
    if (installation.suspendedAt) {
      return jsonError("This installation is suspended on GitHub", 409);
    }
    const report = await syncInstallationByRecordId(installation.id);
    return jsonOk({ ok: report.status !== "FAILED", report });
  } catch (error) {
    if (error instanceof SyncLockError) {
      return jsonError("A sync is already running for this installation", 409);
    }
    if (error instanceof GitHubAppNotConfiguredError) {
      return jsonError("GitHub App is not configured on this server", 503);
    }
    console.error("[api] manual sync failed:", error instanceof Error ? error.name : "unknown");
    return jsonError("Synchronization failed", 500);
  }
}
