import type { NextRequest } from "next/server";
import { can, getInstallationRole } from "@/lib/access";
import { requireApiUser } from "@/lib/api-auth";
import { getDb } from "@/lib/db";
import { isGitHubAppConfigured } from "@/lib/env";
import { getAppJwt } from "@/lib/github/app";
import { githubFetch } from "@/lib/github/rest";
import { jsonError, jsonOk, requireSameOriginJson } from "@/lib/security/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Disconnect (uninstall) a GitHub App installation. Ownership is verified
 * against the session, the installation is removed from GitHub when App
 * credentials are configured, and all local repository/traffic history is
 * deleted via cascading deletes.
 */
export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const sameOrigin = requireSameOriginJson(request);
  if (sameOrigin) return sameOrigin;
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;

  const { id } = await context.params;
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
    return jsonError("Installation not found", 404);
  }
  const db = getDb();
  const installation = await db.gitHubInstallation.findFirst({
    where: { id },
  });
  if (!installation) {
    return jsonError("Installation not found", 404);
  }
  const role = await getInstallationRole(db, authz.userId, installation.id);
  if (!role) return jsonError("Installation not found", 404);
  if (!can(role, "disconnect")) {
    return jsonError("Only an installation owner can disconnect it", 403);
  }

  let remoteRevoked = false;
  if (isGitHubAppConfigured()) {
    try {
      await githubFetch<unknown>(
        `/app/installations/${encodeURIComponent(String(installation.installationId))}`,
        { method: "DELETE", token: getAppJwt(), maxRetries: 0, timeoutMs: 6_000 },
      );
      remoteRevoked = true;
    } catch {
      // Already uninstalled on GitHub or GitHub unavailable; local deletion
      // still removes our copy of the data immediately.
      remoteRevoked = false;
    }
  }

  try {
    await db.gitHubInstallation.delete({ where: { id: installation.id } });
    await db.auditEvent
      .create({
        data: {
          userId: authz.userId,
          actorType: "user",
          action: "installation.disconnected",
          targetType: "installation",
          targetId: String(installation.installationId),
          metadata: { accountLogin: installation.accountLogin, remoteRevoked },
        },
      })
      .catch(() => undefined);
    return jsonOk({ ok: true, remoteRevoked });
  } catch {
    return jsonError("Could not disconnect installation", 500);
  }
}
