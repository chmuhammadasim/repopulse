import type { NextRequest } from "next/server";
import { getPublicAnalytics } from "@/lib/analytics/snapshot";
import { getPublicProfile } from "@/lib/github/public";
import { CACHE_CONNECTED, CACHE_PUBLIC } from "@/lib/svg/http";
import { handleSvgRoute } from "@/lib/svg/route";
import { renderTopReposCard } from "@/lib/svg/lists";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleSvgRoute(request, { requireUsername: true }, async (params, o) => {
    const username = params.username as string;
    const analytics = await getPublicAnalytics(username);
    const metric = params.metric ?? (analytics.length > 0 ? "views" : "stars");

    if (metric === "views" || metric === "clones") {
      // Traffic rankings only use authorized, opted-in snapshots. Without them
      // the renderer shows an informative "not connected" state.
      return {
        svg: renderTopReposCard({ connected: analytics, owner: username }, { ...o, metric }),
        cache: analytics.length > 0 ? CACHE_CONNECTED : "no-store",
      };
    }

    const profile = await getPublicProfile(username);
    return {
      svg: renderTopReposCard(
        {
          connected: analytics,
          publicRepos: profile.repos,
          owner: profile.user.login,
        },
        { ...o, metric },
      ),
      cache: CACHE_PUBLIC,
    };
  });
}
