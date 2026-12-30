import type { NextRequest } from "next/server";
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
      where: { userId: authz.userId },
      include: { _count: { select: { repositories: true } } },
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
        createdAt: installation.createdAt.toISOString(),
      })),
    });
  } catch {
    return jsonError("Could not load installations", 500);
  }
}
