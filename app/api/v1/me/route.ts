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
    const db = getDb();
    const user = await db.user.findUnique({
      where: { id: auth.userId },
      select: { id: true, githubLogin: true, name: true, image: true, createdAt: true },
    });
    if (!user) return jsonError("Account not found", 404);
    const installations = await db.gitHubInstallation.findMany({
      where: installationAccessWhere(auth.userId),
      orderBy: { createdAt: "asc" },
      include: {
        members: { where: { userId: auth.userId }, select: { role: true } },
        _count: { select: { repositories: true } },
      },
    });
    const repositoryCount = installations.reduce((sum, item) => sum + item._count.repositories, 0);
    return publicJson(
      {
        user: {
          id: user.id,
          githubLogin: user.githubLogin,
          name: user.name,
          image: user.image,
          memberSince: user.createdAt,
        },
        installations: installations.map((installation) => ({
          id: installation.id,
          name: installation.accountLogin,
          accountLogin: installation.accountLogin,
          accountType: installation.accountType,
          role: resolveRole({
            userId: installation.userId,
            memberRole: installation.members[0]?.role ?? null,
          }),
          repositoryCount: installation._count.repositories,
        })),
        repositoryCount,
      },
      { version: "v1", generatedAt: new Date().toISOString() },
    );
  } catch {
    return jsonError("Could not load account", 500);
  }
}
