import type { NextRequest } from "next/server";
import { buildDemoProfile } from "@/lib/analytics/aggregate";
import { getPublicAnalytics } from "@/lib/analytics/snapshot";
import { getPublicProfile } from "@/lib/github/public";
import { GitHubNotFoundError } from "@/lib/github/rest";
import { CACHE_CONNECTED, CACHE_PUBLIC } from "@/lib/svg/http";
import { handleSvgRoute } from "@/lib/svg/route";
import { renderStatsCard } from "@/lib/svg/stats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleSvgRoute(request, { requireUsername: true }, async (params, o) => {
    const username = params.username as string;
    const analytics = o.layout === "minimal" ? [] : await getPublicAnalytics(username);
    let profile;
    try {
      profile = await getPublicProfile(username);
    } catch (error) {
      const demoOnly = analytics.length > 0 && analytics.every((item) => item.snapshot.isDemo);
      if (error instanceof GitHubNotFoundError && demoOnly) {
        // The seeded fixture login is not a real GitHub account. Every snapshot
        // is flagged isDemo, so the demo profile and all cards stay clearly
        // labeled "Demo data"; normal unknown usernames still return 404.
        profile = buildDemoProfile(username, analytics);
      } else {
        throw error;
      }
    }
    const svg = renderStatsCard(profile, o, analytics);
    return {
      svg,
      cache: analytics.length > 0 && o.layout !== "minimal" ? CACHE_CONNECTED : CACHE_PUBLIC,
    };
  });
}
