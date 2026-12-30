import type { NextRequest } from "next/server";
import { aggregateReferrers } from "@/lib/analytics/aggregate";
import { getPublicAnalytics } from "@/lib/analytics/snapshot";
import { t } from "@/lib/i18n";
import { renderNotice } from "@/lib/svg/errors";
import { CACHE_CONNECTED } from "@/lib/svg/http";
import { handleSvgRoute } from "@/lib/svg/route";
import { renderReferrersCard } from "@/lib/svg/lists";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleSvgRoute(request, { requireUsername: true }, async (params, o) => {
    const username = params.username as string;
    const analytics = await getPublicAnalytics(username, params.repo);
    if (analytics.length === 0) {
      return { svg: renderNotice(o, "noTraffic"), status: 200, cache: "no-store" };
    }
    const entries = aggregateReferrers(analytics, 10);
    const scope =
      analytics.length === 1
        ? analytics[0]!.fullName
        : `${username} · ${analytics.length} ${t(o.locale, "repositories")}`;
    const isDemo = analytics.every((item) => item.snapshot.isDemo);
    return {
      svg: renderReferrersCard(entries, o, scope, isDemo),
      cache: CACHE_CONNECTED,
    };
  });
}
