import type { NextRequest } from "next/server";
import { installationAccessWhere, resolveRole } from "@/lib/access";
import { requireApiUser } from "@/lib/api-auth";
import { getDb } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/security/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest) {
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;
  try {
    const installations = await getDb().gitHubInstallation.findMany({
      where: installationAccessWhere(authz.userId),
      include: {
        _count: { select: { repositories: true, members: true } },
        members: { where: { userId: authz.userId }, select: { role: true }, take: 1 },
      },
      orderBy: { createdAt: "asc" },
    });
    return jsonOk({
      installations: installations.map((installation) => ({
        id: installation.id,
        installationId: String(installation.installationId),
        accountLogin: installation.accountLogin,
        accountType: installation.accountType,
        suspended: Boolean(installation.suspendedAt),
        repoCount: installation._count.repositories,
        memberCount: installation._count.members,
        role: resolveRole({
          userId: installation.userId === authz.userId ? authz.userId : null,
          memberRole: installation.members[0]?.role,
        }),
        createdAt: installation.createdAt.toISOString(),
      })),
    });
  } catch {
    return jsonError("Could not load installations", 500);
  }
}
