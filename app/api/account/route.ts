import type { NextRequest } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { getDb } from "@/lib/db";
import { isGitHubAppConfigured } from "@/lib/env";
import { getAppJwt } from "@/lib/github/app";
import { githubFetch } from "@/lib/github/rest";
import { jsonError, jsonOk, requireSameOriginJson } from "@/lib/security/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Delete the signed-in user's account and all associated data. Linked GitHub
 * App installations are uninstalled on GitHub (best effort) and then removed
 * locally; cascading deletes clear repositories, traffic history, snapshots,
 * saved components, preferences and audit events.
 */
export async function DELETE(request: NextRequest) {
  const sameOrigin = requireSameOriginJson(request);
  if (sameOrigin) return sameOrigin;
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;

  try {
    const db = getDb();
    const installations = await db.gitHubInstallation.findMany({
      where: { userId: authz.userId },
      select: { id: true, installationId: true },
    });

    if (isGitHubAppConfigured()) {
      await Promise.all(
        installations.map(async (installation) => {
          try {
            await githubFetch<unknown>(
              `/app/installations/${encodeURIComponent(String(installation.installationId))}`,
              { method: "DELETE", token: getAppJwt(), maxRetries: 0, timeoutMs: 6_000 },
            );
          } catch {
            // Best effort: local data is still deleted below.
          }
        }),
      );
    }

    await db.$transaction([
      db.gitHubInstallation.deleteMany({ where: { userId: authz.userId } }),
      db.auditEvent.deleteMany({ where: { userId: authz.userId } }),
      db.user.delete({ where: { id: authz.userId } }),
    ]);
    return jsonOk({ ok: true, installationsRemoved: installations.length });
  } catch (error) {
    console.error(
      "[api] account deletion failed:",
      error instanceof Error ? error.name : "unknown",
    );
    return jsonError("Could not delete account", 500);
  }
}
