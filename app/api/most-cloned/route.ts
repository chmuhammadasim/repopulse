import type { NextRequest } from "next/server";
import { getPublicAnalytics } from "@/lib/analytics/snapshot";
import { CACHE_CONNECTED } from "@/lib/svg/http";
import { handleSvgRoute } from "@/lib/svg/route";
import { renderMostClonedCard } from "@/lib/svg/extras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleSvgRoute(request, { requireUsername: true }, async (params, o) => {
    const username = params.username as string;
    const analytics = await getPublicAnalytics(username, params.repo);
    return {
      svg: renderMostClonedCard(analytics, username, o),
      cache: analytics.length > 0 ? CACHE_CONNECTED : "no-store",
    };
  });
}
