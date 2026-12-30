import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  KeyRound,
  Palette,
  Plug,
  Server,
  ShieldAlert,
  Timer,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SyncButton } from "@/components/dashboard/sync-button";
import { DisconnectButton } from "@/components/dashboard/disconnect-button";
import { PreferencesForm } from "@/components/dashboard/preferences-form";
import { ApiKeysManager } from "@/components/dashboard/api-keys-manager";
import { DeleteAccount } from "@/components/dashboard/delete-account";
import { GitHubIcon } from "@/components/site/github-icon";
import { can, installationAccessWhere, resolveRole } from "@/lib/access";
import { getDashboardUser } from "@/lib/api-auth";
import { getDb } from "@/lib/db";
import { isGitHubAppConfigured } from "@/lib/env";
import { formatDateTime } from "@/lib/format";
import { getInstallUrl } from "@/lib/github/app";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Settings",
};

const INSTALL_ERRORS: Record<string, string> = {
  invalid_request: "GitHub did not send a valid installation id. Start the install flow again.",
  not_configured:
    "Connected mode is not fully configured on this server (database or GitHub App credentials missing).",
  reauth_required:
    "Your session did not include a GitHub OAuth token. Sign out, sign in again and retry the install.",
  verification_failed:
    "GitHub confirmed your account cannot access that installation. Install the App as a repository administrator.",
  already_linked: "That installation is already managed by another RepoPulse account.",
  github_unavailable:
    "GitHub's API was unreachable while linking the installation. Try again shortly.",
};

export default async function DashboardSettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const user = await getDashboardUser();
  if (!user) return null;
  const db = getDb();
  const [installations, preference] = await Promise.all([
    db.gitHubInstallation.findMany({
      where: installationAccessWhere(user.userId),
      include: {
        _count: { select: { repositories: true, members: true } },
        members: { where: { userId: user.userId }, select: { role: true }, take: 1 },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.themePreference.findUnique({ where: { userId: user.userId } }),
  ]);
  const installUrl = getInstallUrl();
  const appConfigured = isGitHubAppConfigured();
  const installError = typeof params.installError === "string" ? params.installError : null;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.16em] text-[#8bb8ff] uppercase">
          Dashboard
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-white">Settings</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
          Manage GitHub App installations, your default generator theme, data exports and account
          deletion.
        </p>
      </div>

      {installError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-400/25 bg-red-400/[0.07] p-4 text-sm text-red-100"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-300" />
          <div>
            <div className="font-medium">GitHub App installation was not linked</div>
            <p className="mt-0.5 text-xs leading-relaxed text-red-200/85">
              {INSTALL_ERRORS[installError] ??
                "An unexpected error occurred while linking the installation."}{" "}
              <Link href="/docs/github-app" className="underline underline-offset-2">
                Setup guide
              </Link>
            </p>
          </div>
        </div>
      )}

      {/* Installations */}
      <section className="card-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 grid size-8 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-[#9ec2ff]">
              <Plug className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-white">GitHub App installations</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Read-only access: Administration (Read) and Metadata (Read). Selected repositories
                only.
              </p>
            </div>
          </div>
          {installUrl ? (
            <Button asChild size="sm">
              <a href={installUrl} target="_blank" rel="noreferrer noopener">
                <GitHubIcon className="size-3.5" />
                {installations.length > 0 ? "Add another installation" : "Connect with GitHub"}
                <ExternalLink className="size-3" />
              </a>
            </Button>
          ) : (
            <Button asChild size="sm" variant="secondary">
              <Link href="/docs/github-app">GitHub App setup guide</Link>
            </Button>
          )}
        </div>

        {!appConfigured && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3.5 text-xs leading-relaxed text-amber-200">
            <Server className="mt-0.5 size-3.5 shrink-0" />
            <div>
              The GitHub App is not configured on this server. Add{" "}
              <code className="font-mono">GITHUB_APP_ID</code>,{" "}
              <code className="font-mono">GITHUB_APP_SLUG</code> and{" "}
              <code className="font-mono">GITHUB_APP_PRIVATE_KEY</code>, then restart. Discovered
              installations can still be viewed and disconnected here.
            </div>
          </div>
        )}

        {installations.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-white/10 px-5 py-8 text-center">
            <p className="text-sm font-medium text-slate-200">No GitHub App installations linked</p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
              Install the read-only GitHub App to discover repositories and start preserving
              lifetime traffic history. Connected repositories stay private until you opt them in.
            </p>
          </div>
        ) : (
          <ul className="mt-5 space-y-3">
            {installations.map((installation) => {
              const role = resolveRole({
                userId: installation.userId === user.userId ? user.userId : null,
                memberRole: installation.members[0]?.role,
              });
              return (
                <li
                  key={installation.id}
                  className="rounded-xl border border-white/[0.08] bg-black/20 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-100">
                          {installation.accountLogin}
                        </span>
                        <Badge variant="secondary">{installation.accountType}</Badge>
                        {installation.suspendedAt ? (
                          <Badge variant="warning">Suspended on GitHub</Badge>
                        ) : (
                          <Badge variant="success">Active</Badge>
                        )}
                        {role && (
                          <Badge
                            variant={
                              role === "OWNER"
                                ? "warning"
                                : role === "ADMIN"
                                  ? "success"
                                  : "outline"
                            }
                          >
                            {role}
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        Installation{" "}
                        <span className="font-mono">{String(installation.installationId)}</span> ·{" "}
                        {installation._count.repositories} repositories ·{" "}
                        {installation._count.members} members · linked{" "}
                        {formatDateTime(installation.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {role && can(role, "sync") ? (
                        <SyncButton installationId={installation.id} />
                      ) : (
                        <span className="text-[11px] text-slate-500">Read-only access</span>
                      )}
                      {role && can(role, "disconnect") && (
                        <DisconnectButton
                          installationId={installation.id}
                          accountLogin={installation.accountLogin}
                        />
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3 text-[11px] leading-relaxed text-slate-500">
          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-400" />
          Disconnecting revokes the installation on GitHub (best effort) and permanently deletes
          stored traffic history for its repositories. Your GitHub repositories and code are never
          modified.
        </div>
      </section>

      {/* Theme preference */}
      <section className="card-surface rounded-2xl p-5">
        <div className="mb-4 flex items-start gap-2.5">
          <span className="mt-0.5 grid size-8 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-[#9ec2ff]">
            <Palette className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-white">Default generator theme</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Used as the starting theme when you open the generator while signed in.
            </p>
          </div>
        </div>
        <PreferencesForm initialTheme={preference?.theme ?? "github-dark"} />
      </section>

      {/* API keys */}
      <section className="card-surface rounded-2xl p-5">
        <div className="mb-4 flex items-start gap-2.5">
          <span className="mt-0.5 grid size-8 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-[#9ec2ff]">
            <KeyRound className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-white">API keys</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Read-only bearer tokens for the JSON API at <code className="font-mono">/api/v1</code>
              . Only a hash is stored; the full key is shown once at creation.
            </p>
          </div>
        </div>
        <ApiKeysManager />
      </section>

      {/* Export */}
      <section className="card-surface rounded-2xl p-5">
        <div className="mb-4 flex items-start gap-2.5">
          <span className="mt-0.5 grid size-8 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-[#9ec2ff]">
            <Download className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-white">Export analytics</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              CSV columns: repository, date, views, unique_views, clones, unique_clones. Daily
              uniques are summed, not deduplicated.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {[7, 30, 90, 365].map((days) => (
            <Button key={days} asChild variant="secondary" size="sm">
              <a href={`/api/export?days=${days}`}>
                <Download className="size-3.5" />
                Last {days} days
              </a>
            </Button>
          ))}
        </div>
      </section>

      {/* Data & privacy summary */}
      <section className="card-surface rounded-2xl p-5">
        <div className="mb-3 flex items-start gap-2.5">
          <span className="mt-0.5 grid size-8 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-[#9ec2ff]">
            <Timer className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-white">Data retention</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              History is kept while an installation is linked so lifetime cards stay accurate.
            </p>
          </div>
        </div>
        <ul className="grid gap-2.5 text-xs leading-relaxed text-slate-400 sm:grid-cols-2">
          <li className="rounded-lg bg-white/[0.02] px-3.5 py-3">
            Public cards read sanitized snapshots for public repositories you explicitly opted in.
            Private repositories are never exposed.
          </li>
          <li className="rounded-lg bg-white/[0.02] px-3.5 py-3">
            Removing a repository from the GitHub App installation deletes its stored history on the
            next discovery or webhook event.
          </li>
        </ul>
        <div className="mt-4">
          <Button asChild variant="ghost" size="sm">
            <Link href="/docs/privacy">Read the full privacy &amp; data guide</Link>
          </Button>
        </div>
      </section>

      {/* Danger zone */}
      <section className="rounded-2xl border border-red-400/20 bg-red-400/[0.035] p-5">
        <div className="mb-4 flex items-start gap-2.5">
          <span className="mt-0.5 grid size-8 place-items-center rounded-lg border border-red-400/25 bg-red-400/10 text-red-300">
            <ShieldAlert className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-red-100">Danger zone</h2>
            <p className="mt-0.5 text-xs text-red-200/70">
              Irreversible actions. Signed in as{" "}
              <span className="font-mono">@{user.githubLogin ?? "unknown"}</span>.
            </p>
          </div>
        </div>
        <DeleteAccount login={user.githubLogin ?? "your account"} />
      </section>
    </div>
  );
}
