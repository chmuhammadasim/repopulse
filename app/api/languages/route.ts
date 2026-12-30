import type { NextRequest } from "next/server";
import { getLanguageBreakdown, getPublicProfile } from "@/lib/github/public";
import { CACHE_PUBLIC } from "@/lib/svg/http";
import { handleSvgRoute } from "@/lib/svg/route";
import { renderLanguagesCard } from "@/lib/svg/stats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleSvgRoute(request, { requireUsername: true }, async (params, o) => {
    const username = params.username as string;
    const profile = await getPublicProfile(username);
    const breakdown = await getLanguageBreakdown(profile.user.login, profile);
    return {
      svg: renderLanguagesCard(breakdown, o, profile.user.login),
      cache: CACHE_PUBLIC,
    };
  });
}
