import { NextResponse, type NextRequest } from "next/server";
import { getDb, isDatabaseConfigured } from "@/lib/db";
import { env } from "@/lib/env";
import { verifyGitHubWebhookSignature } from "@/lib/security/webhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_WEBHOOK_BYTES = 2 * 1024 * 1024;

interface WebhookInstallation {
  id: number;
  account?: { id?: number; login?: string; type?: string };
  suspended_at?: string | null;
}

interface WebhookRepository {
  id: number;
  name?: string;
  full_name?: string;
  private?: boolean;
  owner?: { login?: string };
}

interface InstallationEventPayload {
  action?: string;
  installation?: WebhookInstallation;
  repositories?: WebhookRepository[];
}

interface InstallationRepositoriesPayload {
  action?: string;
  installation?: WebhookInstallation;
  repositories_added?: WebhookRepository[];
  repositories_removed?: WebhookRepository[];
}

function json(body: Record<string, unknown>, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function handleInstallationEvent(payload: InstallationEventPayload): Promise<void> {
  const db = getDb();
  const installation = payload.installation;
  if (!installation?.id) return;
  const installationId = BigInt(installation.id);
  const action = payload.action ?? "";

  if (action === "created") {
    const login = installation.account?.login;
    const owner =
      login && installation.account?.type === "User"
        ? await db.user.findFirst({
            where: { githubLogin: { equals: login, mode: "insensitive" } },
          })
        : null;
    await db.gitHubInstallation.upsert({
      where: { installationId },
      create: {
        installationId,
        accountId: BigInt(installation.account?.id ?? 0),
        accountLogin: login ?? "unknown",
        accountType: installation.account?.type ?? "User",
        userId: owner?.id ?? null,
        suspendedAt: installation.suspended_at ? new Date(installation.suspended_at) : null,
      },
      update: {
        accountLogin: login ?? "unknown",
        accountType: installation.account?.type ?? "User",
        suspendedAt: installation.suspended_at ? new Date(installation.suspended_at) : null,
        ...(owner ? { userId: owner.id } : {}),
      },
    });
    return;
  }

  if (action === "deleted") {
    const existing = await db.gitHubInstallation.findUnique({ where: { installationId } });
    if (existing) {
      await db.gitHubInstallation.delete({ where: { id: existing.id } }).catch(() => undefined);
      await db.auditEvent
        .create({
          data: {
            userId: existing.userId,
            actorType: "github-webhook",
            action: "installation.deleted",
            targetType: "installation",
            targetId: String(installationId),
            metadata: { accountLogin: existing.accountLogin },
          },
        })
        .catch(() => undefined);
    }
    return;
  }

  if (action === "suspend") {
    await db.gitHubInstallation.updateMany({
      where: { installationId },
      data: {
        suspendedAt: installation.suspended_at ? new Date(installation.suspended_at) : new Date(),
      },
    });
    return;
  }

  if (action === "unsuspend") {
    await db.gitHubInstallation.updateMany({
      where: { installationId },
      data: { suspendedAt: null },
    });
  }
}

async function handleInstallationRepositories(
  payload: InstallationRepositoriesPayload,
): Promise<void> {
  const db = getDb();
  const installation = payload.installation;
  if (!installation?.id) return;
  const record = await db.gitHubInstallation.findUnique({
    where: { installationId: BigInt(installation.id) },
  });
  if (!record) return;

  const added = payload.repositories_added ?? [];
  for (const repo of added) {
    if (!repo.id || !repo.full_name) continue;
    const [owner, name] = repo.full_name.split("/");
    if (!owner || !name) continue;
    await db.repository.upsert({
      where: { githubId: BigInt(repo.id) },
      create: {
        githubId: BigInt(repo.id),
        installationId: record.id,
        owner,
        name,
        fullName: repo.full_name,
        isPrivate: Boolean(repo.private),
        isPublic: false,
      },
      update: {
        installationId: record.id,
        owner,
        name,
        fullName: repo.full_name,
        isPrivate: Boolean(repo.private),
        ...(repo.private ? { isPublic: false } : {}),
      },
    });
  }

  const removedIds = (payload.repositories_removed ?? [])
    .filter((repo) => Boolean(repo.id))
    .map((repo) => BigInt(repo.id));
  if (removedIds.length > 0) {
    await db.repository.deleteMany({
      where: { installationId: record.id, githubId: { in: removedIds } },
    });
  }
  await db.publicMetricSnapshot
    .deleteMany({ where: { repository: { installationId: record.id, isPrivate: true } } })
    .catch(() => undefined);
}

/**
 * GitHub App webhook endpoint. Signatures are verified against the raw body
 * before any JSON parsing or database work. Keep handlers fast: GitHub expects
 * a prompt 2xx and retries failed deliveries.
 */
export async function POST(request: NextRequest) {
  const secret = env.GITHUB_WEBHOOK_SECRET;
  if (!secret) {
    return json({ error: "Webhook secret is not configured" }, 503);
  }
  const rawBody = await request.text();
  if (rawBody.length > MAX_WEBHOOK_BYTES) {
    return json({ error: "Payload too large" }, 413);
  }
  const signature = request.headers.get("x-hub-signature-256");
  if (!verifyGitHubWebhookSignature(rawBody, signature, secret)) {
    return json({ error: "Invalid signature" }, 401);
  }
  const event = request.headers.get("x-github-event") ?? "";
  if (event === "ping") return json({ ok: true, pong: true });

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody) as unknown;
  } catch {
    return json({ error: "Invalid JSON payload" }, 400);
  }
  if (!isDatabaseConfigured()) {
    return json({ error: "Database is not configured" }, 503);
  }

  try {
    if (event === "installation") {
      await handleInstallationEvent(payload as InstallationEventPayload);
      return json({ ok: true, event });
    }
    if (event === "installation_repositories") {
      await handleInstallationRepositories(payload as InstallationRepositoriesPayload);
      return json({ ok: true, event });
    }
    return json({ ok: true, ignored: true, event }, 202);
  } catch (error) {
    console.error(
      "[webhook] handler failed:",
      error instanceof Error ? error.name : "unknown error",
    );
    // Non-2xx lets GitHub retry transient database failures.
    return json({ error: "Webhook processing failed" }, 500);
  }
}
