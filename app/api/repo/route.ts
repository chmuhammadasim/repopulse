import type { NextRequest } from "next/server";
import { getPublicAnalytics } from "@/lib/analytics/snapshot";
import { getPublicRepo } from "@/lib/github/public";
import { GitHubNotFoundError } from "@/lib/github/rest";
import { renderNotice } from "@/lib/svg/errors";
import { CACHE_CONNECTED, CACHE_PUBLIC } from "@/lib/svg/http";
import { handleSvgRoute } from "@/lib/svg/route";
import { renderRepoTrafficCard, renderTrafficOverviewCard } from "@/lib/svg/traffic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleSvgRoute(request, { requireUsername: true }, async (params, o) => {
    const username = params.username as string;
    const repo = params.repo;

    if (!repo) {
      const analytics = await getPublicAnalytics(username);
      if (analytics.length === 0) {
        return {
          svg: renderNotice(o, "noTraffic"),
          status: 200,
          cache: "no-store",
        };
      }
      return {
        svg: renderTrafficOverviewCard(analytics, o, username),
        cache: CACHE_CONNECTED,
      };
    }

    const analytics = await getPublicAnalytics(username, repo);
    if (analytics.length > 0) {
      return {
        svg: renderRepoTrafficCard({ ownerLogin: username, analytics }, o),
        cache: CACHE_CONNECTED,
      };
    }

    try {
      const publicRepo = await getPublicRepo(username, repo);
      return {
        svg: renderRepoTrafficCard({ ownerLogin: username, publicRepo }, o),
        cache: CACHE_PUBLIC,
      };
    } catch (error) {
      if (error instanceof GitHubNotFoundError) {
        // Covers missing, private and un-opted-in repositories without
        // revealing whether a private repository exists.
        return {
          svg: renderNotice(o, "repoNotFound"),
          status: 404,
          cache: "no-store",
        };
      }
      throw error;
    }
  });
}
