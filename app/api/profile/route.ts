import type { NextRequest } from "next/server";
import { getPublicProfile } from "@/lib/github/public";
import { CACHE_PUBLIC } from "@/lib/svg/http";
import { handleSvgRoute } from "@/lib/svg/route";
import { renderProfileCard } from "@/lib/svg/stats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleSvgRoute(request, { requireUsername: true }, async (params, o) => {
    const profile = await getPublicProfile(params.username as string);
    return { svg: renderProfileCard(profile, { ...o, width: o.width }), cache: CACHE_PUBLIC };
  });
}
