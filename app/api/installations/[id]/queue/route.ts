import { z } from "zod";
import type { NextRequest } from "next/server";
import { can, getInstallationRole } from "@/lib/access";
import { summarizeQueue } from "@/lib/analytics/organizations";
import { requireApiUser } from "@/lib/api-auth";
import { getDb } from "@/lib/db";
import { jsonError, jsonOk, readJsonBody, requireSameOriginJson } from "@/lib/security/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("retry"), repositoryId: z.string().min(1).max(64) }).strict(),
  z.object({ action: z.literal("retry-all") }).strict(),
]);

/** Sync queue health and dead-letter repositories for an installation. */
export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;
  const { id } = await context.params;
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return jsonError("Installation not found", 404);
  try {
    const db = getDb();
    const role = await getInstallationRole(db, authz.userId, id);
    if (!role) return jsonError("Installation not found", 404);
    const tasks = await db.syncTask.findMany({
      where: { installationId: id },
      include: { repository: { select: { id: true, fullName: true, name: true } } },
      orderBy: [{ updatedAt: "desc" }],
    });
    const summary = summarizeQueue(tasks, new Date());
    const deadLetters = tasks
      .filter((task) => task.status === "DEAD_LETTER")
      .map((task) => ({
        repositoryId: task.repositoryId,
        fullName: task.repository?.fullName ?? "Removed repository",
        attempts: task.attempts,
        maxAttempts: task.maxAttempts,
        lastError: task.lastError,
        updatedAt: task.updatedAt.toISOString(),
      }));
    return jsonOk({
      role,
      canManage: can(role, "manageQueue"),
      summary,
      deadLetters,
    });
  } catch {
    return jsonError("Could not load sync queue", 500);
  }
}

/** Requeue one or all dead-letter repositories. */
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const sameOrigin = requireSameOriginJson(request);
  if (sameOrigin) return sameOrigin;
  const authz = await requireApiUser();
  if (!authz.ok) return authz.response;
  const { id } = await context.params;
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return jsonError("Installation not found", 404);

  const body = await readJsonBody(request);
  if (!body.ok) return jsonError(body.error, body.status);
  const parsed = bodySchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(
      'Body must be { action: "retry", repositoryId } or { action: "retry-all" }',
      400,
    );
  }

  try {
    const db = getDb();
    const role = await getInstallationRole(db, authz.userId, id);
    if (!role) return jsonError("Installation not found", 404);
    if (!can(role, "manageQueue")) {
      return jsonError("Viewer access cannot manage the sync queue", 403);
    }
    const now = new Date();
    const where =
      parsed.data.action === "retry"
        ? { installationId: id, repositoryId: parsed.data.repositoryId, status: "DEAD_LETTER" }
        : { installationId: id, status: "DEAD_LETTER" };
    const existing = await db.syncTask.count({ where });
    if (parsed.data.action === "retry" && existing === 0) {
      return jsonError("No dead-letter task found for that repository", 404);
    }
    if (existing === 0) return jsonOk({ requeued: 0 });
    const result = await db.syncTask.updateMany({
      where,
      data: {
        status: "QUEUED",
        attempts: 0,
        nextAttemptAt: now,
        lastError: null,
        startedAt: null,
        finishedAt: null,
        jobId: null,
      },
    });
    await db.auditEvent
      .create({
        data: {
          userId: authz.userId,
          installationId: id,
          actorType: "user",
          action: "sync_queue.requeued",
          targetType: "installation",
          targetId: id,
          metadata:
            parsed.data.action === "retry"
              ? { repositoryId: parsed.data.repositoryId }
              : { all: true, count: result.count },
        },
      })
      .catch(() => undefined);
    return jsonOk({ requeued: result.count });
  } catch (error) {
    console.error("[api] requeue failed:", error instanceof Error ? error.name : "unknown");
    return jsonError("Could not requeue sync tasks", 500);
  }
}
