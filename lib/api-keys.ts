import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { jsonError } from "@/lib/security/http";

export const API_KEY_PREFIX = "rp_live";
const KEY_PATTERN = /^rp_live_([a-f0-9]{8})_([A-Za-z0-9_-]{32,})$/;

export interface GeneratedApiKey {
  token: string;
  prefix: string;
  keyHash: string;
}

export function hashApiKey(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function generateApiKey(): GeneratedApiKey {
  const prefix = randomBytes(4).toString("hex");
  const secret = randomBytes(32).toString("base64url");
  const token = `${API_KEY_PREFIX}_${prefix}_${secret}`;
  return { token, prefix, keyHash: hashApiKey(token) };
}

export type ApiKeyAuth =
  | { ok: true; userId: string; githubLogin: string | null; keyId: string; prefix: string }
  | { ok: false; response: Response };

export function readBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) return null;
  const token = match[1]?.trim();
  return token || null;
}

export async function authenticateApiKey(
  request: Request,
  db: ReturnType<typeof import("@/lib/db").getDb>,
): Promise<ApiKeyAuth> {
  const token = readBearerToken(request);
  if (!token || !KEY_PATTERN.test(token)) {
    return {
      ok: false,
      response: jsonError("Invalid or missing API key", 401, {
        "WWW-Authenticate": 'Bearer realm="RepoPulse API"',
      }),
    };
  }
  const prefix = token.split("_")[2] ?? "";
  const key = await db.apiKey.findUnique({
    where: { prefix },
    select: {
      id: true,
      userId: true,
      keyHash: true,
      revokedAt: true,
      user: { select: { githubLogin: true } },
    },
  });
  if (!key || key.revokedAt) {
    return {
      ok: false,
      response: jsonError("Invalid or revoked API key", 401, {
        "WWW-Authenticate": 'Bearer realm="RepoPulse API"',
      }),
    };
  }
  const expected = Buffer.from(key.keyHash, "utf8");
  const actual = Buffer.from(hashApiKey(token), "utf8");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return {
      ok: false,
      response: jsonError("Invalid or revoked API key", 401, {
        "WWW-Authenticate": 'Bearer realm="RepoPulse API"',
      }),
    };
  }
  void db.apiKey
    .update({ where: { id: key.id }, data: { lastUsedAt: new Date() } })
    .catch(() => undefined);
  return {
    ok: true,
    userId: key.userId,
    githubLogin: key.user.githubLogin,
    keyId: key.id,
    prefix,
  };
}

export function maskApiKeyPrefix(prefix: string): string {
  return `${API_KEY_PREFIX}_${prefix}_••••`;
}
