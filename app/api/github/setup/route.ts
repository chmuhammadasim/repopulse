import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { auth } from "@/lib/auth";
import { getAuthSecret } from "@/lib/auth-secret";
import { getDb, isDatabaseConfigured } from "@/lib/db";
import { isGitHubAppConfigured } from "@/lib/env";
import { getInstallation, verifyUserInstallationAccess } from "@/lib/github/app";
import { refreshInstallationRepositories } from "@/lib/analytics/sync";
import { originFromRequest } from "@/lib/url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function redirect(request: NextRequest, path: string, status: 302 | 303 = 302): NextResponse {
  return NextResponse.redirect(new URL(path, originFromRequest(request)), status);
}

/**
 * GitHub App setup callback. GitHub sends the browser here after installation
 * with `installation_id` and `setup_action`. We never trust that id on its own:
 * the signed-in user's GitHub OAuth token must be able to access the
 * installation, and an installation linked to another account cannot be claimed.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const installationIdRaw = params.get("installation_id") ?? "";
  const setupAction = params.get("setup_action") ?? "install";

  if (!/^\d{1,20}$/.test(installationIdRaw)) {
    return redirect(request, "/dashboard/settings?installError=invalid_request");
  }
  if (!isDatabaseConfigured() || !isGitHubAppConfigured()) {
    return redirect(request, "/dashboard/settings?installError=not_configured");
  }

  let session;
  try {
    session = await auth();
  } catch {
    session = null;
  }
  if (!session?.user?.id) {
    return redirect(
      request,
      `/signin?callbackUrl=${encodeURIComponent(`/dashboard/settings?install=resume&installation_id=${installationIdRaw}`)}`,
    );
  }

  const db = getDb();
  const user = await db.user.findUnique({ where: { id: session.user.id } });
  if (!user) {
    return redirect(request, "/signin");
  }

  // Read the encrypted Auth.js JWT to obtain the user's GitHub OAuth token.
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const secureCookie = forwardedProto === "https" || new URL(request.url).protocol === "https:";
  const cookieName = secureCookie ? "__Secure-authjs.session-token" : "authjs.session-token";
  let userAccessToken: string | undefined;
  try {
    const token = await getToken({
      req: request,
      secret: getAuthSecret(),
      salt: cookieName,
      cookieName,
      secureCookie,
    });
    userAccessToken = token?.oauthAccessToken;
  } catch {
    userAccessToken = undefined;
  }
  if (!userAccessToken) {
    return redirect(request, "/dashboard/settings?installError=reauth_required");
  }

  // 1) Confirm the signed-in GitHub user can access this installation.
  const hasAccess = await verifyUserInstallationAccess(userAccessToken, installationIdRaw);
  if (!hasAccess) {
    return redirect(request, "/dashboard/settings?installError=verification_failed");
  }

  // 2) Load installation metadata via the GitHub App (not from query params).
  let installation;
  try {
    installation = await getInstallation(installationIdRaw);
  } catch {
    return redirect(request, "/dashboard/settings?installError=github_unavailable");
  }
  const installationId = BigInt(installation.id);

  // 3) Respect existing ownership; never allow an installation to be stolen.
  const existing = await db.gitHubInstallation.findUnique({ where: { installationId } });
  if (existing?.userId && existing.userId !== user.id) {
    return redirect(request, "/dashboard/settings?installError=already_linked");
  }

  const record = await db.gitHubInstallation.upsert({
    where: { installationId },
    create: {
      installationId,
      accountId: BigInt(installation.account.id),
      accountLogin: installation.account.login,
      accountType: installation.account.type,
      userId: user.id,
      suspendedAt: installation.suspended_at ? new Date(installation.suspended_at) : null,
    },
    update: {
      accountId: BigInt(installation.account.id),
      accountLogin: installation.account.login,
      accountType: installation.account.type,
      userId: user.id,
      suspendedAt: installation.suspended_at ? new Date(installation.suspended_at) : null,
    },
  });

  // Mirror legacy ownership into the RBAC membership table so multi-admin
  // organization dashboards work for both old and newly linked installations.
  await db.installationMember
    .upsert({
      where: { installationId_userId: { installationId: record.id, userId: user.id } },
      create: { installationId: record.id, userId: user.id, role: "OWNER" },
      update: { role: "OWNER" },
    })
    .catch(() => undefined);

  let discovered = 0;
  try {
    discovered = await refreshInstallationRepositories(record.id);
  } catch {
    // Linking succeeded; the dashboard can retry repository discovery via sync.
    discovered = 0;
  }

  await db.auditEvent
    .create({
      data: {
        userId: user.id,
        installationId: record.id,
        actorType: "user",
        action: "installation.linked",
        targetType: "installation",
        targetId: installationIdRaw,
        metadata: {
          accountLogin: installation.account.login,
          setupAction,
          repositorySelection: installation.repository_selection ?? null,
          discovered,
        },
      },
    })
    .catch(() => undefined);

  return redirect(request, `/dashboard?installed=1&repos=${discovered}`);
}
