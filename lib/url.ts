import { headers } from "next/headers";

function configuredAppUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  return raw ? raw.replace(/\/+$/, "") : null;
}

/** Derive the public origin from proxy headers (Vercel, reverse proxies, local). */
export function originFromHeaders(headerList: Headers): string {
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  if (!host) return configuredAppUrl() ?? "http://localhost:3000";
  const firstHost = host.split(",")[0]?.trim() || "localhost:3000";
  const forwardedProto = headerList.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(firstHost);
  const proto = forwardedProto || (isLocal ? "http" : "https");
  return `${proto}://${firstHost}`;
}

export function originFromRequest(request: Request): string {
  return configuredAppUrl() ?? originFromHeaders(request.headers);
}

/** Base URL for generated README links on server-rendered pages. */
export async function getRequestBaseUrl(): Promise<string> {
  const configured = configuredAppUrl();
  if (configured) return configured;
  const headerList = await headers();
  return originFromHeaders(headerList);
}
