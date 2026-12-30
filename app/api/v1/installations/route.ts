import type { NextRequest } from "next/server";
import { installationAccessWhere, resolveRole } from "@/lib/access";
import { getDb } from "@/lib/db";
import { publicJson, requirePublicApiAuth } from "@/lib/public-api";
import { jsonError } from "@/lib/security/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requirePublicApiAuth(request);
  if (!auth.ok) return auth.response;
  try {
    const installations = await getDb().gitHubInstallation.findMany({
      where: installationAccessWhere(auth.userId),
      orderBy: { createdAt: "asc" },
      include: {
        members: { where: { userId: auth.userId }, select: { role: true } },
        _count: { select: { repositories: true, members: true } },
      },
    });
    return publicJson(
      {
        installations: installations.map((installation) => ({
          id: installation.id,
          installationId: String(installation.installationId),
          name: installation.accountLogin,
          accountLogin: installation.accountLogin,
          accountType: installation.accountType,
          role: resolveRole({
            userId: installation.userId,
            memberRole: installation.members[0]?.role ?? null,
          }),
          repositoryCount: installation._count.repositories,
          memberCount: installation._count.members,
          createdAt: installation.createdAt,
        })),
      },
      { version: "v1", generatedAt: new Date().toISOString() },
    );
  } catch {
    return jsonError("Could not load installations", 500);
  }
}
