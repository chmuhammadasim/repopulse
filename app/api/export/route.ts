import type { NextRequest } from "next/server";
import { getExportRows, normalizeDays } from "@/lib/analytics/queries";
import { requireApiUser } from "@/lib/api-auth";
import { getDb } from "@/lib/db";
import { jsonError } from "@/lib/security/http";
import { rateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csvCell(value: string | number): string {
  let text = String(value);
  // Prevent spreadsheet formula injection for text fields.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

/** Export the signed-in user's daily traffic as CSV. */
export async function GET(request: NextRequest) {
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;

  const limited = await rateLimit("api:export", authz.userId, { limit: 20, windowMs: 60_000 });
  if (!limited.allowed) {
    return jsonError("Too many export requests", 429, {
      "Retry-After": String(limited.retryAfterSeconds),
    });
  }

  const params = request.nextUrl.searchParams;
  const days = normalizeDays(params.get("days"));
  const repoId = params.get("repo");
  if (repoId) {
    const owned = await getDb().repository.findFirst({
      where: { id: repoId, installation: { userId: authz.userId } },
      select: { id: true },
    });
    if (!owned) return jsonError("Repository not found", 404);
  }

  try {
    const rows = await getExportRows(authz.userId, days, repoId);
    const header = ["repository", "date", "views", "unique_views", "clones", "unique_clones"];
    const lines = [header.join(",")];
    for (const row of rows) {
      lines.push(
        [
          csvCell(row.repository),
          csvCell(row.date),
          row.views,
          row.uniqueViews,
          row.clones,
          row.uniqueClones,
        ].join(","),
      );
    }
    const csv = `${lines.join("\n")}\n`;
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="repopulse-export-${days}d.csv"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[api] export failed:", error instanceof Error ? error.name : "unknown");
    return jsonError("Could not export analytics", 500);
  }
}
