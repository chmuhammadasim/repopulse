import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { getDb } from "@/lib/db";
import { jsonError, jsonOk, readJsonBody, requireSameOriginJson } from "@/lib/security/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const renameSchema = z
  .object({
    name: z
      .string()
      .transform((value) => value.replace(/[\u0000-\u001f\u007f]/g, "").trim())
      .refine((value) => value.length >= 1 && value.length <= 60, "Name must be 1–60 characters"),
  })
  .strict();

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const sameOrigin = requireSameOriginJson(request);
  if (sameOrigin) return sameOrigin;
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;

  const { id } = await context.params;
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return jsonError("Component not found", 404);
  const body = await readJsonBody(request);
  if (!body.ok) return jsonError(body.error, body.status);
  const parsed = renameSchema.safeParse(body.data);
  if (!parsed.success) return jsonError("Name must be 1–60 characters", 400);

  try {
    const result = await getDb().cardConfiguration.updateMany({
      where: { id, userId: authz.userId },
      data: { name: parsed.data.name },
    });
    if (result.count === 0) return jsonError("Component not found", 404);
    return jsonOk({ ok: true });
  } catch {
    return jsonError("Could not update component", 500);
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const sameOrigin = requireSameOriginJson(request);
  if (sameOrigin) return sameOrigin;
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;

  const { id } = await context.params;
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return jsonError("Component not found", 404);
  try {
    const result = await getDb().cardConfiguration.deleteMany({
      where: { id, userId: authz.userId },
    });
    if (result.count === 0) return jsonError("Component not found", 404);
    return jsonOk({ ok: true });
  } catch {
    return jsonError("Could not delete component", 500);
  }
}
