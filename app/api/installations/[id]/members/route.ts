import { z } from "zod";
import type { NextRequest } from "next/server";
import { can, getInstallationRole } from "@/lib/access";
import { requireApiUser } from "@/lib/api-auth";
import { getDb } from "@/lib/db";
import { jsonError, jsonOk, readJsonBody, requireSameOriginJson } from "@/lib/security/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z
  .object({
    githubLogin: z.string().trim().min(1).max(40),
    role: z.enum(["VIEWER", "ADMIN", "OWNER"]).default("VIEWER"),
  })
  .strict();

function mapMember(member: {
  id: string;
  role: string;
  createdAt: Date;
  user: { id: string; githubLogin: string | null; name: string | null; image: string | null };
}) {
  return {
    id: member.id,
    userId: member.user.id,
    githubLogin: member.user.githubLogin,
    name: member.user.name,
    image: member.user.image,
    role: member.role,
    createdAt: member.createdAt.toISOString(),
  };
}

/** List members of an installation the signed-in user can access. */
export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;

  const { id } = await context.params;
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return jsonError("Installation not found", 404);

  try {
    const db = getDb();
    const role = await getInstallationRole(db, authz.userId, id);
    if (!role) return jsonError("Installation not found", 404);
    const members = await db.installationMember.findMany({
      where: { installationId: id },
      include: { user: { select: { id: true, githubLogin: true, name: true, image: true } } },
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    });
    return jsonOk({
      role,
      canManage: can(role, "manageMembers"),
      members: members.map(mapMember),
    });
  } catch {
    return jsonError("Could not load members", 500);
  }
}

/** Add an existing RepoPulse user to an installation by GitHub login. */
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const sameOrigin = requireSameOriginJson(request);
  if (sameOrigin) return sameOrigin;
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;

  const { id } = await context.params;
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return jsonError("Installation not found", 404);

  const body = await readJsonBody(request);
  if (!body.ok) return jsonError(body.error, body.status);
  const parsed = bodySchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError("Body must be { githubLogin: string, role: VIEWER | ADMIN | OWNER }", 400);
  }

  try {
    const db = getDb();
    const actorRole = await getInstallationRole(db, authz.userId, id);
    if (!actorRole) return jsonError("Installation not found", 404);
    if (!can(actorRole, "manageMembers")) {
      return jsonError("Viewer access cannot manage members", 403);
    }
    const wantedRole = parsed.data.role;
    if (wantedRole === "OWNER" && actorRole !== "OWNER") {
      return jsonError("Only an owner can grant owner access", 403);
    }
    if (wantedRole === "ADMIN" && actorRole !== "OWNER") {
      return jsonError("Only an owner can add admin access; admins may add viewers", 403);
    }

    const login = parsed.data.githubLogin.replace(/^@/, "");
    const target = await db.user.findFirst({
      where: { githubLogin: { equals: login, mode: "insensitive" } },
      select: { id: true, githubLogin: true, name: true, image: true },
    });
    if (!target) {
      return jsonError(
        "No RepoPulse account matches that GitHub login. They must sign in once before being added.",
        404,
      );
    }

    const existing = await db.installationMember.findUnique({
      where: { installationId_userId: { installationId: id, userId: target.id } },
    });
    if (existing) return jsonError("That user is already a member", 409);

    const member = await db.installationMember.create({
      data: { installationId: id, userId: target.id, role: wantedRole },
      include: { user: { select: { id: true, githubLogin: true, name: true, image: true } } },
    });
    await db.auditEvent
      .create({
        data: {
          userId: authz.userId,
          installationId: id,
          actorType: "user",
          action: "installation.member_added",
          targetType: "user",
          targetId: target.id,
          metadata: { role: wantedRole, githubLogin: target.githubLogin },
        },
      })
      .catch(() => undefined);

    return jsonOk({ member: mapMember(member) }, 201);
  } catch (error) {
    console.error("[api] add member failed:", error instanceof Error ? error.name : "unknown");
    return jsonError("Could not add member", 500);
  }
}
