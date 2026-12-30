import { z } from "zod";
import type { NextRequest } from "next/server";
import { can, getInstallationRole, normalizeRole, type Role } from "@/lib/access";
import { requireApiUser } from "@/lib/api-auth";
import { getDb } from "@/lib/db";
import { jsonError, jsonOk, readJsonBody, requireSameOriginJson } from "@/lib/security/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const patchSchema = z.object({ role: z.enum(["VIEWER", "ADMIN", "OWNER"]) }).strict();

async function ownerCount(installationId: string): Promise<number> {
  return getDb().installationMember.count({ where: { installationId, role: "OWNER" } });
}

/**
 * Role changes. Owners can manage every role (keeping at least one owner);
 * admins can only promote/demote viewers, never touch owners or other admins.
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; memberId: string }> },
) {
  const sameOrigin = requireSameOriginJson(request);
  if (sameOrigin) return sameOrigin;
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;

  const { id, memberId } = await context.params;
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id) || !/^[A-Za-z0-9_-]{8,64}$/.test(memberId)) {
    return jsonError("Member not found", 404);
  }
  const body = await readJsonBody(request);
  if (!body.ok) return jsonError(body.error, body.status);
  const parsed = patchSchema.safeParse(body.data);
  if (!parsed.success) return jsonError("Body must be { role: VIEWER | ADMIN | OWNER }", 400);

  try {
    const db = getDb();
    const actorRole = await getInstallationRole(db, authz.userId, id);
    if (!actorRole) return jsonError("Member not found", 404);
    if (!can(actorRole, "manageMembers")) {
      return jsonError("Viewer access cannot manage members", 403);
    }
    const target = await db.installationMember.findFirst({
      where: { id: memberId, installationId: id },
      include: { user: { select: { githubLogin: true } } },
    });
    if (!target) return jsonError("Member not found", 404);

    const nextRole = parsed.data.role as Role;
    const targetRole = normalizeRole(target.role);
    if (actorRole === "ADMIN") {
      if (targetRole !== "VIEWER" || nextRole === "OWNER") {
        return jsonError("Admins can only change viewer access; an owner must manage admins", 403);
      }
    }
    if (targetRole === "OWNER" && nextRole !== "OWNER") {
      if ((await ownerCount(id)) <= 1) {
        return jsonError("An installation must keep at least one owner", 409);
      }
    }

    const updated = await db.installationMember.update({
      where: { id: target.id },
      data: { role: nextRole },
      include: { user: { select: { id: true, githubLogin: true, name: true, image: true } } },
    });
    await db.auditEvent
      .create({
        data: {
          userId: authz.userId,
          installationId: id,
          actorType: "user",
          action: "installation.member_role_changed",
          targetType: "user",
          targetId: target.userId,
          metadata: { from: target.role, to: nextRole, githubLogin: target.user.githubLogin },
        },
      })
      .catch(() => undefined);

    return jsonOk({
      member: {
        id: updated.id,
        userId: updated.user.id,
        githubLogin: updated.user.githubLogin,
        name: updated.user.name,
        image: updated.user.image,
        role: updated.role,
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("[api] update member failed:", error instanceof Error ? error.name : "unknown");
    return jsonError("Could not update member", 500);
  }
}

/** Remove a member. At least one owner must always remain. */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string; memberId: string }> },
) {
  const sameOrigin = requireSameOriginJson(request);
  if (sameOrigin) return sameOrigin;
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;

  const { id, memberId } = await context.params;
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id) || !/^[A-Za-z0-9_-]{8,64}$/.test(memberId)) {
    return jsonError("Member not found", 404);
  }

  try {
    const db = getDb();
    const actorRole = await getInstallationRole(db, authz.userId, id);
    if (!actorRole) return jsonError("Member not found", 404);
    if (!can(actorRole, "manageMembers")) {
      return jsonError("Viewer access cannot manage members", 403);
    }
    const target = await db.installationMember.findFirst({
      where: { id: memberId, installationId: id },
      include: { user: { select: { githubLogin: true } } },
    });
    if (!target) return jsonError("Member not found", 404);

    const targetRole = normalizeRole(target.role);
    if (actorRole === "ADMIN" && targetRole !== "VIEWER") {
      return jsonError("Admins can only remove viewer access; an owner must remove admins", 403);
    }
    if (targetRole === "OWNER" && (await ownerCount(id)) <= 1) {
      return jsonError("An installation must keep at least one owner", 409);
    }

    await db.installationMember.delete({ where: { id: target.id } });
    await db.auditEvent
      .create({
        data: {
          userId: authz.userId,
          installationId: id,
          actorType: "user",
          action: "installation.member_removed",
          targetType: "user",
          targetId: target.userId,
          metadata: { role: target.role, githubLogin: target.user.githubLogin },
        },
      })
      .catch(() => undefined);
    return jsonOk({ ok: true });
  } catch (error) {
    console.error("[api] remove member failed:", error instanceof Error ? error.name : "unknown");
    return jsonError("Could not remove member", 500);
  }
}
