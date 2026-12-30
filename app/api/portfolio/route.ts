import type { NextRequest } from "next/server";
import { getPublicAnalytics } from "@/lib/analytics/snapshot";
import { getPublicProfileWithDemoFallback } from "@/lib/github/public";
import { CACHE_CONNECTED, CACHE_PUBLIC } from "@/lib/svg/http";
import { handleSvgRoute } from "@/lib/svg/route";
import { renderPortfolioCard } from "@/lib/svg/extras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleSvgRoute(request, { requireUsername: true }, async (params, o) => {
    const username = params.username as string;
    const analytics = await getPublicAnalytics(username);
    const profile = await getPublicProfileWithDemoFallback(username, analytics);
    return {
      svg: renderPortfolioCard(profile, analytics, o),
      cache: analytics.length > 0 ? CACHE_CONNECTED : CACHE_PUBLIC,
    };
  });
}
