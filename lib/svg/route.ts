import type { NextRequest } from "next/server";
import { GitHubApiError, GitHubNotFoundError, GitHubRateLimitError } from "@/lib/github/rest";
import { parseCardParams, type CardParams, type Layout, type ParseOptions } from "@/lib/params";
import { getClientIp } from "@/lib/security/http";
import { rateLimit, rateLimitHeaders } from "@/lib/security/rate-limit";
import { CACHE_NONE, svgResponse, type SvgResponseOptions } from "@/lib/svg/http";
import { renderInvalidParamsCard, renderNotice, type NoticeKind } from "@/lib/svg/errors";
import { resolveNoticeOptions, resolveOptions, type RenderOptions } from "@/lib/svg/core";

export interface SvgRouteOutput {
  svg: string;
  status?: number;
  cache?: string;
  extraHeaders?: Record<string, string>;
}

export interface SvgRouteConfig extends ParseOptions {
  rateLimit?: number;
  rateWindowMs?: number;
  scope?: string;
}

function rawParam(request: NextRequest, key: string): string | null {
  return request.nextUrl.searchParams.get(key);
}

/** Standard 400 response for invalid query parameters. */
export function invalidSvgResponse(request: NextRequest, error: string): Response {
  const svg = renderInvalidParamsCard(
    rawParam(request, "theme"),
    rawParam(request, "locale"),
    error,
  );
  return svgResponse(request, svg, { status: 400, cache: CACHE_NONE });
}

export function noticeOptionsForParams(params: CardParams): RenderOptions {
  return resolveOptions(params);
}

export function renderErrorNotice(
  request: NextRequest,
  error: unknown,
  o: RenderOptions,
  options: { notFound?: NoticeKind; status?: number } = {},
): Response {
  if (error instanceof GitHubRateLimitError) {
    return svgResponse(request, renderNotice(o, "rateLimit"), {
      status: 200,
      cache: CACHE_NONE,
    });
  }
  if (error instanceof GitHubNotFoundError) {
    return svgResponse(request, renderNotice(o, options.notFound ?? "userNotFound"), {
      status: options.status ?? 404,
      cache: CACHE_NONE,
    });
  }
  if (error instanceof GitHubApiError) {
    return svgResponse(request, renderNotice(o, "unavailable"), {
      status: 200,
      cache: CACHE_NONE,
    });
  }
  console.error(
    "[svg] unexpected render failure:",
    error instanceof Error ? error.name : "unknown error",
  );
  return svgResponse(request, renderNotice(o, "generic"), {
    status: 200,
    cache: CACHE_NONE,
  });
}

/**
 * Shared pipeline for public SVG endpoints:
 * rate limit -> validate params -> execute handler -> ETag/cache response,
 * with graceful SVG cards for invalid input and upstream failures.
 */
export async function handleSvgRoute(
  request: NextRequest,
  config: SvgRouteConfig,
  handler: (params: CardParams, o: RenderOptions) => Promise<SvgRouteOutput> | SvgRouteOutput,
): Promise<Response> {
  const scope = config.scope ?? request.nextUrl.pathname.replace(/^\/api\//, "");
  const limit = config.rateLimit ?? 600;
  const windowMs = config.rateWindowMs ?? 60_000;
  const ip = getClientIp(request.headers);
  const limited = await rateLimit(`svg:${scope}`, ip, { limit, windowMs });
  if (!limited.allowed) {
    const notice = resolveNoticeOptions({
      theme: rawParam(request, "theme"),
      locale: rawParam(request, "locale"),
    });
    return svgResponse(request, renderNotice(notice, "rateLimit"), {
      status: 200,
      cache: CACHE_NONE,
      extraHeaders: rateLimitHeaders(limited),
    });
  }

  const parsed = parseCardParams(request.nextUrl.searchParams, {
    requireUsername: config.requireUsername,
    defaultLayout: config.defaultLayout as Layout | undefined,
  });
  if (!parsed.success) {
    return svgResponse(
      request,
      renderInvalidParamsCard(
        rawParam(request, "theme"),
        rawParam(request, "locale"),
        parsed.error,
      ),
      { status: 400, cache: CACHE_NONE },
    );
  }

  const params = parsed.params;
  const o = resolveOptions(params);
  try {
    const output = await handler(params, o);
    const responseOptions: SvgResponseOptions = {
      status: output.status ?? 200,
      cache: output.cache,
      extraHeaders: { ...rateLimitHeaders(limited), ...(output.extraHeaders ?? {}) },
    };
    return svgResponse(request, output.svg, responseOptions);
  } catch (error) {
    return renderErrorNotice(request, error, o, { notFound: "userNotFound" });
  }
}

/** Helper used by routes that want a standard notice card response. */
export function noticeResponse(
  request: NextRequest,
  o: RenderOptions,
  kind: NoticeKind,
  options: { status?: number; cache?: string; title?: string; message?: string } = {},
): Response {
  return svgResponse(request, renderNotice(o, kind, options), {
    status: options.status ?? 200,
    cache: options.cache ?? CACHE_NONE,
  });
}
