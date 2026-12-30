import type { NextRequest } from "next/server";
import { getPublicAnalytics } from "@/lib/analytics/snapshot";
import { renderNotice } from "@/lib/svg/errors";
import { CACHE_CONNECTED } from "@/lib/svg/http";
import { handleSvgRoute } from "@/lib/svg/route";
import { renderHeatmapCard } from "@/lib/svg/traffic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleSvgRoute(request, { requireUsername: true }, async (params, o) => {
    const username = params.username as string;
    const analytics = await getPublicAnalytics(username, params.repo);
    if (analytics.length === 0) {
      return { svg: renderNotice(o, "noTraffic"), status: 200, cache: "no-store" };
    }
    return {
      svg: renderHeatmapCard(analytics, o, username),
      cache: CACHE_CONNECTED,
    };
  });
}
