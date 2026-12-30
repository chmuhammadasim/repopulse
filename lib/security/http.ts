import { NextResponse } from "next/server";

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "local";
}

/**
 * Same-origin check for cookie-authenticated mutations (defense in depth on
 * top of SameSite=Lax cookies). Allows non-browser clients without an Origin
 * header unless the request is explicitly marked cross-site.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") return false;

  const allowed = new Set<string>();
  try {
    allowed.add(new URL(request.url).origin);
  } catch {
    // ignore malformed request URL
  }
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (appUrl) {
    try {
      allowed.add(new URL(appUrl).origin);
    } catch {
      // ignore malformed env URL
    }
  }
  const authUrl = process.env.AUTH_URL;
  if (authUrl) {
    try {
      allowed.add(new URL(authUrl).origin);
    } catch {
      // ignore
    }
  }

  if (!origin) return true;
  try {
    return allowed.has(new URL(origin).origin);
  } catch {
    return false;
  }
}

export function jsonError(
  message: string,
  status: number,
  extra?: Record<string, string>,
): NextResponse {
  return NextResponse.json(
    { error: message },
    { status, headers: { "Cache-Control": "no-store", ...(extra ?? {}) } },
  );
}

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

const MAX_JSON_BYTES = 32 * 1024;

export async function readJsonBody(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; error: string; status: number }> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return { ok: false, error: "Content-Type must be application/json", status: 415 };
  }
  const text = await request.text();
  if (text.length > MAX_JSON_BYTES) {
    return { ok: false, error: "Request body is too large", status: 413 };
  }
  if (!text.trim()) return { ok: true, data: {} };
  try {
    return { ok: true, data: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, error: "Invalid JSON body", status: 400 };
  }
}

/** Best-effort in-memory limiter for unauthenticated JSON endpoints. */
export function requireSameOriginJson(request: Request): NextResponse | null {
  if (!isSameOrigin(request)) {
    return jsonError("Cross-origin request rejected", 403);
  }
  return null;
}
