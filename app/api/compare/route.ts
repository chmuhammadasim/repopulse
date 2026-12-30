import type { NextRequest } from "next/server";
import { getPublicAnalytics } from "@/lib/analytics/snapshot";
import { getPublicProfile, getPublicRepo } from "@/lib/github/public";
import { GitHubNotFoundError } from "@/lib/github/rest";
import { renderNotice } from "@/lib/svg/errors";
import { CACHE_CONNECTED, CACHE_PUBLIC } from "@/lib/svg/http";
import { handleSvgRoute } from "@/lib/svg/route";
import { renderCompareCard, type CompareRow } from "@/lib/svg/lists";
import type { MetricValue } from "@/lib/analytics/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleSvgRoute(request, { requireUsername: true }, async (params, o) => {
    const username = params.username as string;
    const repoList = params.repos ?? [];
    if (repoList.length < 2) {
      return {
        svg: renderNotice(o, "invalid", {
          message:
            'Provide at least two repositories with the "repos" parameter, e.g. repos=project-a,project-b.',
        }),
        status: 400,
        cache: "no-store",
      };
    }

    const analytics = await getPublicAnalytics(username);
    const byName = new Map(analytics.map((item) => [item.name.toLowerCase(), item]));
    const allConnected = repoList.every((name) => byName.has(name.toLowerCase()));
    const metric: MetricValue = params.metric ?? (allConnected ? "views" : "stars");

    if (metric === "views" || metric === "clones") {
      if (!allConnected) {
        return {
          svg: renderNotice(o, "noPublicData", {
            message:
              "Traffic comparison requires connected public analytics for every selected repository. Stars and forks comparisons work without connecting.",
          }),
          status: 200,
          cache: "no-store",
        };
      }
      const rows: CompareRow[] = repoList.map((name) => {
        const item = byName.get(name.toLowerCase())!;
        return {
          name: item.name,
          fullName: item.fullName,
          value: metric === "clones" ? item.snapshot.lifetime.clones : item.snapshot.lifetime.views,
        };
      });
      const isDemo = analytics.every((item) => item.snapshot.isDemo);
      return {
        svg: renderCompareCard({ rows, metric, owner: username, connectedData: true, isDemo }, o),
        cache: CACHE_CONNECTED,
      };
    }

    const profile = await getPublicProfile(username);
    const publicMap = new Map(profile.repos.map((repo) => [repo.name.toLowerCase(), repo]));
    const missing = repoList.filter((name) => !publicMap.has(name.toLowerCase()));
    const fetched = await Promise.all(
      missing.map(async (name) => {
        try {
          return await getPublicRepo(username, name);
        } catch (error) {
          if (error instanceof GitHubNotFoundError) return null;
          throw error;
        }
      }),
    );
    if (fetched.some((repo) => repo === null)) {
      return {
        svg: renderNotice(o, "repoNotFound"),
        status: 404,
        cache: "no-store",
      };
    }
    for (const repo of fetched) {
      if (repo) publicMap.set(repo.name.toLowerCase(), repo);
    }
    const rows: CompareRow[] = repoList.map((name) => {
      const repo = publicMap.get(name.toLowerCase())!;
      return {
        name: repo.name,
        fullName: repo.fullName,
        value: metric === "forks" ? repo.forks : repo.stars,
      };
    });
    return {
      svg: renderCompareCard({ rows, metric, owner: profile.user.login, connectedData: false }, o),
      cache: CACHE_PUBLIC,
    };
  });
}
