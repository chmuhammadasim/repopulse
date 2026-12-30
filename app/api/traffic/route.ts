import type { NextRequest } from "next/server";
import { getPublicAnalytics } from "@/lib/analytics/snapshot";
import { t } from "@/lib/i18n";
import { renderNotice } from "@/lib/svg/errors";
import { CACHE_CONNECTED } from "@/lib/svg/http";
import { handleSvgRoute } from "@/lib/svg/route";
import { renderTrafficOverviewCard } from "@/lib/svg/traffic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleSvgRoute(request, { requireUsername: true }, async (params, o) => {
    const username = params.username as string;
    const analytics = await getPublicAnalytics(username, params.repo);
    if (analytics.length === 0) {
      // Private, un-opted-in and non-existent repositories all render the same
      // neutral notice so private repositories are never revealed.
      const message = params.repo
        ? `${t(o.locale, "noTrafficBody")} ${t(o.locale, "privateNotPublicBody")}`
        : undefined;
      return {
        svg: renderNotice(o, "noTraffic", { message }),
        status: 200,
        cache: "no-store",
      };
    }
    return {
      svg: renderTrafficOverviewCard(analytics, o, username),
      cache: CACHE_CONNECTED,
    };
  });
}
