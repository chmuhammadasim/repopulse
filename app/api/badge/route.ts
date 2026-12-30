import type { NextRequest } from "next/server";
import {
  computeGrowth,
  milestoneLabel,
  milestoneReached,
  nextMilestone,
} from "@/lib/analytics/aggregate";
import { getPublicAnalytics } from "@/lib/analytics/snapshot";
import type { BadgeType } from "@/lib/params";
import { formatPercent } from "@/lib/format";
import { getPublicProfile } from "@/lib/github/public";
import { t } from "@/lib/i18n";
import { renderBadge, renderUnavailableBadge, type BadgeTone } from "@/lib/svg/badges";
import { fitText, fmt } from "@/lib/svg/core";
import { CACHE_CONNECTED, CACHE_PUBLIC } from "@/lib/svg/http";
import { handleSvgRoute } from "@/lib/svg/route";
import { combinedSeries } from "@/lib/svg/traffic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CONNECTED_TYPES: BadgeType[] = [
  "views",
  "visitors",
  "unique-views",
  "clones",
  "unique-clones",
  "growth",
  "milestone",
];

function defaultLabel(locale: string, type: BadgeType): string {
  switch (type) {
    case "views":
      return t(locale, "views");
    case "visitors":
    case "unique-views":
      return t(locale, "dailyUniques");
    case "clones":
      return t(locale, "clones");
    case "unique-clones":
      return t(locale, "dailyCloneUniques");
    case "growth":
      return t(locale, "growth");
    case "milestone":
      return `${t(locale, "views")} ${t(locale, "milestone")}`;
    case "stars":
      return t(locale, "stars");
    case "forks":
      return t(locale, "forks");
    case "followers":
      return t(locale, "followers");
    case "repos":
      return t(locale, "publicRepos");
  }
}

export async function GET(request: NextRequest) {
  return handleSvgRoute(request, { requireUsername: true }, async (params, o) => {
    const username = params.username as string;
    const type: BadgeType = params.type ?? "views";
    // Badges are intrinsically sized; width/height parameters are ignored.
    const badgeO = { ...o, width: undefined, height: undefined };
    const baseLabel = params.label ?? defaultLabel(o.locale, type);
    const label = fitText(baseLabel, 180, 11);

    if (CONNECTED_TYPES.includes(type)) {
      const analytics = await getPublicAnalytics(username, params.repo);
      if (analytics.length === 0) {
        return { svg: renderUnavailableBadge(label, badgeO), status: 200, cache: "no-store" };
      }
      let views = 0;
      let uniqueViews = 0;
      let clones = 0;
      let uniqueClones = 0;
      for (const item of analytics) {
        views += item.snapshot.lifetime.views;
        uniqueViews += item.snapshot.lifetime.uniqueViewsDailySum;
        clones += item.snapshot.lifetime.clones;
        uniqueClones += item.snapshot.lifetime.uniqueClonesDailySum;
      }
      const isDemo = analytics.every((item) => item.snapshot.isDemo);
      const finalLabel = isDemo ? fitText(`${label} · ${t(o.locale, "demoData")}`, 220, 11) : label;
      let value = "";
      let tone: BadgeTone = "brand";
      switch (type) {
        case "views":
          value = fmt(o, views);
          break;
        case "visitors":
        case "unique-views":
          value = fmt(o, uniqueViews);
          break;
        case "clones":
          value = fmt(o, clones);
          break;
        case "unique-clones":
          value = fmt(o, uniqueClones);
          break;
        case "growth": {
          const growth = computeGrowth(combinedSeries(analytics), o.period, "views");
          if (growth.direction === "new") {
            value = t(o.locale, "newLabel");
            tone = "brand";
          } else if (growth.changePercent === null) {
            value = "—";
            tone = "neutral";
          } else {
            value = formatPercent(growth.changePercent, o.locale);
            tone =
              growth.direction === "up"
                ? "positive"
                : growth.direction === "down"
                  ? "negative"
                  : "neutral";
          }
          break;
        }
        case "milestone":
        default: {
          const reached = milestoneReached(views);
          if (reached) {
            value = `${milestoneLabel(reached)}+`;
            tone = "brand";
          } else {
            const next = nextMilestone(views) ?? 1_000;
            value = `${fmt(o, views)} / ${milestoneLabel(next)}`;
            tone = "neutral";
          }
          break;
        }
      }
      return {
        svg: renderBadge({ label: finalLabel, value, tone }, badgeO),
        cache: CACHE_CONNECTED,
      };
    }

    const profile = await getPublicProfile(username);
    let value = "0";
    switch (type) {
      case "stars":
        value = fmt(o, profile.stats.stars);
        break;
      case "forks":
        value = fmt(o, profile.stats.forks);
        break;
      case "followers":
        value = fmt(o, profile.user.followers);
        break;
      case "repos":
      default:
        value = fmt(o, profile.user.publicRepos);
        break;
    }
    return {
      svg: renderBadge({ label, value, tone: "brand" }, badgeO),
      cache: CACHE_PUBLIC,
    };
  });
}
