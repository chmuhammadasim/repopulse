import type { NextRequest } from "next/server";
import { installationAccessWhere } from "@/lib/access";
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
    const repos = await db.repository.findMany({
      where: { installation: installationAccessWhere(auth.userId) },
      orderBy: [{ stars: "desc" }, { fullName: "asc" }],
      select: {
        id: true,
        fullName: true,
        name: true,
        owner: true,
        description: true,
        language: true,
        stars: true,
        forks: true,
        openIssues: true,
        isPrivate: true,
        isPublic: true,
        lastSyncedAt: true,
        installation: { select: { id: true, accountLogin: true, accountType: true } },
      },
    });
    const totals = await db.dailyTraffic.groupBy({
      by: ["repositoryId"],
      where: { repository: { installation: installationAccessWhere(auth.userId) } },
      _sum: { views: true, uniqueViews: true, clones: true, uniqueClones: true },
    });
    const byRepo = new Map(totals.map((row) => [row.repositoryId, row._sum]));
    return publicJson(
      {
        repositories: repos.map((repo) => {
          const sum = byRepo.get(repo.id);
          return {
            id: repo.id,
            fullName: repo.fullName,
            name: repo.name,
            owner: repo.owner,
            description: repo.description,
            language: repo.language,
            stars: repo.stars,
            forks: repo.forks,
            openIssues: repo.openIssues,
            isPrivate: repo.isPrivate,
            isPublic: repo.isPublic,
            lastSyncedAt: repo.lastSyncedAt,
            installation: repo.installation,
            traffic: {
              views: sum?.views ?? 0,
              uniqueViews: sum?.uniqueViews ?? 0,
              clones: sum?.clones ?? 0,
              uniqueClones: sum?.uniqueClones ?? 0,
            },
          };
        }),
      },
      { version: "v1", generatedAt: new Date().toISOString() },
    );
  } catch {
    return jsonError("Could not load repositories", 500);
  }
}
