import type { NextRequest } from "next/server";
import { getPublicAnalytics } from "@/lib/analytics/snapshot";
import { CACHE_CONNECTED } from "@/lib/svg/http";
import { handleSvgRoute } from "@/lib/svg/route";
import { renderStreakCard } from "@/lib/svg/extras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleSvgRoute(request, { requireUsername: true }, async (params, o) => {
    const username = params.username as string;
    const analytics = await getPublicAnalytics(username, params.repo);
    const scope = params.repo ? `${username}/${params.repo}` : username;
    return {
      svg: renderStreakCard(analytics, username, scope, o),
      cache: analytics.length > 0 ? CACHE_CONNECTED : "no-store",
    };
  });
}
