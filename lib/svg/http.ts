import { createHash } from "node:crypto";

export const CACHE_PUBLIC = "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400";
export const CACHE_CONNECTED = "public, max-age=900, s-maxage=3600, stale-while-revalidate=86400";
export const CACHE_NONE = "no-store";

export interface SvgResponseOptions {
  status?: number;
  cache?: string;
  extraHeaders?: Record<string, string>;
}

function baseHeaders(cache: string, etag: string, extra?: Record<string, string>): Headers {
  const headers = new Headers({
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Cache-Control": cache,
    ETag: etag,
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "cross-origin",
    ...(extra ?? {}),
  });
  return headers;
}

function etagMatches(ifNoneMatch: string | null, etag: string): boolean {
  if (!ifNoneMatch) return false;
  const target = etag.replace(/^W\//, "");
  return ifNoneMatch
    .split(",")
    .map((part) => part.trim().replace(/^W\//, ""))
    .some((part) => part === target || part === "*");
}

/**
 * Build an SVG HTTP response with weak ETag validation, CDN cache directives
 * and defensive headers. 304 responses are returned for matching ETags on 200s.
 */
export function svgResponse(
  request: Request,
  svg: string,
  options: SvgResponseOptions = {},
): Response {
  const { status = 200, cache = CACHE_NONE, extraHeaders } = options;
  const hash = createHash("sha1").update(svg).digest("base64url").slice(0, 20);
  const etag = `W/"${hash}"`;
  const headers = baseHeaders(cache, etag, extraHeaders);

  if (status === 200 && etagMatches(request.headers.get("if-none-match"), etag)) {
    return new Response(null, { status: 304, headers });
  }

  headers.set("Content-Length", String(Buffer.byteLength(svg, "utf8")));
  return new Response(svg, { status, headers });
}
