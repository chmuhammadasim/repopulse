import { z } from "zod";
import type { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { requireApiUser } from "@/lib/api-auth";
import { getDb } from "@/lib/db";
import { jsonError, jsonOk, readJsonBody, requireSameOriginJson } from "@/lib/security/http";
import { normalizeHex, resolveThemeId } from "@/lib/themes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const colorSchema = z
  .string()
  .refine((value) => normalizeHex(value) !== null, "Invalid hex color")
  .transform((value) => normalizeHex(value) as string);

const putSchema = z
  .object({
    theme: z.string().refine((value) => resolveThemeId(value) !== null, "Unknown theme"),
    customColors: z
      .object({
        background: colorSchema.optional(),
        title: colorSchema.optional(),
        text: colorSchema.optional(),
        border: colorSchema.optional(),
      })
      .strict()
      .nullable()
      .optional(),
  })
  .strict();

export async function GET(_request: NextRequest) {
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;
  try {
    const preference = await getDb().themePreference.findUnique({
      where: { userId: authz.userId },
    });
    return jsonOk({
      theme: preference?.theme ?? "github-dark",
      customColors: preference?.customColors ?? null,
    });
  } catch {
    return jsonError("Could not load preferences", 500);
  }
}

export async function PUT(request: NextRequest) {
  const sameOrigin = requireSameOriginJson(request);
  if (sameOrigin) return sameOrigin;
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;

  const body = await readJsonBody(request);
  if (!body.ok) return jsonError(body.error, body.status);
  const parsed = putSchema.safeParse(body.data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return jsonError(issue?.message ?? "Invalid preferences", 400);
  }
  const theme = resolveThemeId(parsed.data.theme) as string;
  const customColors = parsed.data.customColors ?? null;
  try {
    const preference = await getDb().themePreference.upsert({
      where: { userId: authz.userId },
      create: {
        userId: authz.userId,
        theme,
        customColors: (customColors ?? undefined) as Prisma.InputJsonValue | undefined,
      },
      update: {
        theme,
        customColors: (customColors ?? Prisma.DbNull) as
          Prisma.InputJsonValue | typeof Prisma.DbNull,
      },
    });
    return jsonOk({ theme: preference.theme, customColors: preference.customColors });
  } catch {
    return jsonError("Could not save preferences", 500);
  }
}
