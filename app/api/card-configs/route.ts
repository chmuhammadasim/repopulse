import { z } from "zod";
import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { requireApiUser } from "@/lib/api-auth";
import { COMPONENTS } from "@/lib/components-registry";
import { getDb } from "@/lib/db";
import { jsonError, jsonOk, readJsonBody, requireSameOriginJson } from "@/lib/security/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ENDPOINTS = new Set(COMPONENTS.map((component) => component.endpoint));
const MAX_PRESETS = 50;

const paramValue = z.union([z.string().max(300), z.number().finite(), z.boolean()]);
const paramsSchema = z
  .record(z.string().regex(/^[a-z][a-z0-9_]{0,31}$/), paramValue)
  .refine((value) => Object.keys(value).length <= 30, "Too many parameters");

const createSchema = z
  .object({
    name: z
      .string()
      .transform((value) => value.replace(/[\u0000-\u001f\u007f]/g, "").trim())
      .refine((value) => value.length >= 1 && value.length <= 60, "Name must be 1–60 characters"),
    endpoint: z.string().refine((value) => ALLOWED_ENDPOINTS.has(value), "Unsupported endpoint"),
    params: paramsSchema,
  })
  .strict();

function formatConfig(config: {
  id: string;
  name: string;
  endpoint: string;
  params: Prisma.JsonValue;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: config.id,
    name: config.name,
    endpoint: config.endpoint,
    params: config.params,
    createdAt: config.createdAt.toISOString(),
    updatedAt: config.updatedAt.toISOString(),
  };
}

export async function GET(_request: NextRequest) {
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;
  try {
    const configs = await getDb().cardConfiguration.findMany({
      where: { userId: authz.userId },
      orderBy: { updatedAt: "desc" },
      take: MAX_PRESETS,
    });
    return jsonOk({ configs: configs.map(formatConfig) });
  } catch {
    return jsonError("Could not load saved components", 500);
  }
}

export async function POST(request: NextRequest) {
  const sameOrigin = requireSameOriginJson(request);
  if (sameOrigin) return sameOrigin;
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;

  const body = await readJsonBody(request);
  if (!body.ok) return jsonError(body.error, body.status);
  const parsed = createSchema.safeParse(body.data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return jsonError(
      issue ? `${issue.path.join(".") || "body"}: ${issue.message}` : "Invalid request body",
      400,
    );
  }

  try {
    const db = getDb();
    const count = await db.cardConfiguration.count({ where: { userId: authz.userId } });
    if (count >= MAX_PRESETS) {
      return jsonError(`You can save up to ${MAX_PRESETS} components. Delete one first.`, 400);
    }
    const config = await db.cardConfiguration.create({
      data: {
        userId: authz.userId,
        name: parsed.data.name,
        endpoint: parsed.data.endpoint,
        params: parsed.data.params as Prisma.InputJsonValue,
      },
    });
    return jsonOk({ config: formatConfig(config) }, 201);
  } catch (error) {
    console.error(
      "[api] save card config failed:",
      error instanceof Error ? error.name : "unknown",
    );
    return jsonError("Could not save component", 500);
  }
}
