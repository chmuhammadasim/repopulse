import type { NextRequest } from "next/server";
import { buildDemoProfile } from "@/lib/analytics/aggregate";
import { computeDiscoveryScore } from "@/lib/analytics/extras";
import { getPublicAnalytics } from "@/lib/analytics/snapshot";
import { getPublicProfileWithDemoFallback, getPublicRepo } from "@/lib/github/public";
import { GitHubNotFoundError } from "@/lib/github/rest";
import { t } from "@/lib/i18n";
import { CACHE_NONE, CACHE_PUBLIC } from "@/lib/svg/http";
import { renderNotice } from "@/lib/svg/errors";
import { handleSvgRoute } from "@/lib/svg/route";
import { discoveryCardForProfile, renderDiscoveryCard } from "@/lib/svg/extras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleSvgRoute(request, { requireUsername: true }, async (params, o) => {
    const username = params.username as string;
    if (params.repo) {
      try {
        const repo = await getPublicRepo(username, params.repo);
        return {
          svg: renderDiscoveryCard({ repo, result: computeDiscoveryScore(repo), repoCount: 1 }, o),
          cache: CACHE_PUBLIC,
        };
      } catch (error) {
        if (error instanceof GitHubNotFoundError) {
          const analytics = await getPublicAnalytics(username, params.repo);
          if (analytics.length > 0 && analytics.every((item) => item.snapshot.isDemo)) {
            const profile = buildDemoProfile(username, analytics);
            const repo = profile.repos.find(
              (candidate) => candidate.name.toLowerCase() === params.repo!.toLowerCase(),
            );
            if (repo) {
              return {
                svg: renderDiscoveryCard(
                  { repo, result: computeDiscoveryScore(repo), repoCount: 1 },
                  o,
                ),
                cache: CACHE_PUBLIC,
              };
            }
          }
          return { svg: renderNotice(o, "repoNotFound"), status: 404, cache: CACHE_NONE };
        }
        throw error;
      }
    }
    const analytics = await getPublicAnalytics(username);
    const profile = await getPublicProfileWithDemoFallback(username, analytics);
    const input = discoveryCardForProfile(profile);
    if (!input) {
      return {
        svg: renderNotice(o, "noPublicData", {
          title: t(o.locale, "discoveryTitle"),
          message: t(o.locale, "noPublicDataBody"),
        }),
        status: 200,
        cache: CACHE_NONE,
      };
    }
    return { svg: renderDiscoveryCard(input, o), cache: CACHE_PUBLIC };
  });
}
