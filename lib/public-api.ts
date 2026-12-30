import { NextResponse } from "next/server";
import { authenticateApiKey } from "@/lib/api-keys";
import { getDb } from "@/lib/db";
import { isDatabaseConfigured } from "@/lib/env";
import { jsonError } from "@/lib/security/http";
import { rateLimit, rateLimitHeaders } from "@/lib/security/rate-limit";

export type PublicApiAuth =
  | { ok: true; userId: string; githubLogin: string | null; keyId: string; prefix: string }
  | { ok: false; response: Response };

export const PUBLIC_API_LIMIT = { limit: 120, windowMs: 60_000 };

export async function requirePublicApiAuth(request: Request): Promise<PublicApiAuth> {
  if (!isDatabaseConfigured()) {
    return { ok: false, response: jsonError("API is not configured on this server", 503) };
  }
  let auth;
  try {
    auth = await authenticateApiKey(request, getDb());
  } catch {
    return { ok: false, response: jsonError("Database unavailable", 503) };
  }
  if (!auth.ok) return auth;
  const limited = await rateLimit("public-api", auth.keyId, PUBLIC_API_LIMIT);
  if (!limited.allowed) {
    return {
      ok: false,
      response: jsonError("Rate limit exceeded", 429, rateLimitHeaders(limited)),
    };
  }
  return auth;
}

export function publicJson<T>(data: T, meta?: Record<string, unknown>, status = 200): NextResponse {
  return NextResponse.json(
    { data, ...(meta ? { meta } : {}) },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        "X-RepoPulse-API": "v1",
      },
    },
  );
}

export function parseRepoParam(
  value: string | null,
): { owner: string; name: string; fullName: string } | null {
  if (!value) return null;
  const trimmed = value.trim();
  const match = /^([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([A-Za-z0-9._-]{1,100})$/.exec(trimmed);
  if (!match) return null;
  const owner = match[1] ?? "";
  const name = match[2] ?? "";
  if (name === "." || name === ".." || name.endsWith(".git")) return null;
  return { owner, name, fullName: `${owner}/${name}` };
}
