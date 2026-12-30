import { z } from "zod";
import type { NextRequest } from "next/server";
import { refreshPublicSnapshot, SNAPSHOT_KIND } from "@/lib/analytics/snapshot";
import { can, getInstallationRole } from "@/lib/access";
import { requireApiUser } from "@/lib/api-auth";
import { getDb } from "@/lib/db";
import { jsonError, jsonOk, readJsonBody, requireSameOriginJson } from "@/lib/security/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ isPublic: z.boolean() }).strict();

/**
 * Explicit opt-in/opt-out for public README analytics. Private repositories
 * can never be opted in. Turning analytics off deletes the sanitized snapshot
 * immediately; turning it on regenerates the snapshot from stored data.
 */
export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const sameOrigin = requireSameOriginJson(request);
  if (sameOrigin) return sameOrigin;
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;

  const body = await readJsonBody(request);
  if (!body.ok) return jsonError(body.error, body.status);
  const parsed = bodySchema.safeParse(body.data);
  if (!parsed.success) return jsonError("Body must be { isPublic: boolean }", 400);

  const { id } = await context.params;
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return jsonError("Repository not found", 404);

  try {
    const db = getDb();
    const repo = await db.repository.findFirst({
      where: { id },
      select: { id: true, installationId: true, isPrivate: true, isPublic: true, fullName: true },
    });
    if (!repo) return jsonError("Repository not found", 404);
    const role = await getInstallationRole(db, authz.userId, repo.installationId);
    if (!role) return jsonError("Repository not found", 404);
    if (!can(role, "manageRepositories")) {
      return jsonError("Viewer access cannot change public analytics", 403);
    }

    const wantsPublic = parsed.data.isPublic;
    if (wantsPublic && repo.isPrivate) {
      return jsonError("Private repositories can never be published in public cards", 400);
    }

    const updated = await db.repository.update({
      where: { id: repo.id },
      data: { isPublic: wantsPublic },
      select: { id: true, isPublic: true },
    });

    let hasPublicSnapshot = false;
    if (wantsPublic) {
      hasPublicSnapshot = await refreshPublicSnapshot(repo.id, db);
    } else {
      await db.publicMetricSnapshot.deleteMany({
        where: { repositoryId: repo.id, kind: SNAPSHOT_KIND },
      });
    }

    await db.auditEvent
      .create({
        data: {
          userId: authz.userId,
          actorType: "user",
          action: wantsPublic
            ? "repository.public_analytics_enabled"
            : "repository.public_analytics_disabled",
          targetType: "repository",
          targetId: repo.id,
          metadata: { fullName: repo.fullName },
        },
      })
      .catch(() => undefined);

    return jsonOk({ ok: true, isPublic: updated.isPublic, hasPublicSnapshot });
  } catch (error) {
    console.error("[api] privacy update failed:", error instanceof Error ? error.name : "unknown");
    return jsonError("Could not update public analytics setting", 500);
  }
}
