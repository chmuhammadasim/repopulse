import type { NextRequest } from "next/server";
import { t } from "@/lib/i18n";
import { CACHE_NONE, CACHE_PUBLIC } from "@/lib/svg/http";
import { renderNotice } from "@/lib/svg/errors";
import { handleSvgRoute } from "@/lib/svg/route";
import { renderQrCard } from "@/lib/svg/extras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleSvgRoute(request, { requireUsername: false }, async (params, o) => {
    let target = params.url;
    if (!target) {
      if (!params.username) {
        return {
          svg: renderNotice(o, "invalid", {
            message: t(o.locale, "invalidConfigHint"),
          }),
          status: 400,
          cache: CACHE_NONE,
        };
      }
      target = `https://github.com/${encodeURIComponent(params.username)}${params.repo ? `/${encodeURIComponent(params.repo)}` : ""}`;
    }
    return { svg: renderQrCard(target, o), cache: CACHE_PUBLIC };
  });
}
