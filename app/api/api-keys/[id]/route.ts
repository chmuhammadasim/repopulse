import type { NextRequest } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { getDb } from "@/lib/db";
import { jsonError, jsonOk, requireSameOriginJson } from "@/lib/security/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sameOrigin = requireSameOriginJson(request);
  if (sameOrigin) return sameOrigin;
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;
  const { id } = await params;
  if (!ID_PATTERN.test(id)) return jsonError("API key not found", 404);
  try {
    const db = getDb();
    const key = await db.apiKey.findFirst({
      where: { id, userId: authz.userId },
      select: { id: true, name: true, prefix: true, revokedAt: true },
    });
    if (!key) return jsonError("API key not found", 404);
    if (!key.revokedAt) {
      await db.apiKey.update({ where: { id: key.id }, data: { revokedAt: new Date() } });
      await db.auditEvent.create({
        data: {
          userId: authz.userId,
          actorType: "user",
          action: "api_key.revoked",
          targetType: "api_key",
          targetId: key.id,
          metadata: { name: key.name, prefix: key.prefix },
        },
      });
    }
    return jsonOk({ ok: true });
  } catch {
    return jsonError("Could not revoke API key", 500);
  }
}
