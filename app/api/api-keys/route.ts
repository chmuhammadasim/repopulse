import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { generateApiKey } from "@/lib/api-keys";
import { getDb } from "@/lib/db";
import { jsonError, jsonOk, readJsonBody, requireSameOriginJson } from "@/lib/security/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_ACTIVE_KEYS = 10;

const bodySchema = z.object({ name: z.string().trim().min(1).max(64) }).strict();

function mapKey(key: {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: key.id,
    name: key.name,
    prefix: key.prefix,
    lastUsedAt: key.lastUsedAt,
    revokedAt: key.revokedAt,
    createdAt: key.createdAt,
  };
}

export async function GET() {
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;
  try {
    const keys = await getDb().apiKey.findMany({
      where: { userId: authz.userId, revokedAt: null },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        prefix: true,
        lastUsedAt: true,
        revokedAt: true,
        createdAt: true,
      },
    });
    return jsonOk({ keys: keys.map(mapKey), maxActive: MAX_ACTIVE_KEYS });
  } catch {
    return jsonError("Could not load API keys", 500);
  }
}

export async function POST(request: NextRequest) {
  const sameOrigin = requireSameOriginJson(request);
  if (sameOrigin) return sameOrigin;
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;
  const body = await readJsonBody(request);
  if (!body.ok) return jsonError(body.error, body.status);
  const parsed = bodySchema.safeParse(body.data);
  if (!parsed.success) return jsonError("Provide a key name up to 64 characters", 400);

  try {
    const db = getDb();
    const active = await db.apiKey.count({
      where: { userId: authz.userId, revokedAt: null },
    });
    if (active >= MAX_ACTIVE_KEYS) {
      return jsonError(`You can have at most ${MAX_ACTIVE_KEYS} active API keys`, 409);
    }
    const generated = generateApiKey();
    const key = await db.apiKey.create({
      data: {
        userId: authz.userId,
        name: parsed.data.name,
        prefix: generated.prefix,
        keyHash: generated.keyHash,
      },
      select: {
        id: true,
        name: true,
        prefix: true,
        lastUsedAt: true,
        revokedAt: true,
        createdAt: true,
      },
    });
    await db.auditEvent.create({
      data: {
        userId: authz.userId,
        actorType: "user",
        action: "api_key.created",
        targetType: "api_key",
        targetId: key.id,
        metadata: { name: key.name, prefix: key.prefix },
      },
    });
    return jsonOk({ key: mapKey(key), token: generated.token }, 201);
  } catch {
    return jsonError("Could not create API key", 500);
  }
}
