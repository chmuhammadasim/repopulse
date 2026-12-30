import type { Metadata } from "next";
import Link from "next/link";
import { Building2, GitFork, Eye, Users, AlertTriangle, Clock3 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MembersManager } from "@/components/dashboard/members-manager";
import { QueuePanel } from "@/components/dashboard/queue-panel";
import { getDashboardUser } from "@/lib/api-auth";
import { getOrganizationDashboards } from "@/lib/analytics/organizations";
import { formatDateTime, formatNumber } from "@/lib/format";
import { getInstallUrl } from "@/lib/github/app";
import { isArchiveConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Organizations",
};

export default async function OrganizationsPage() {
  const user = await getDashboardUser();
  if (!user) return null;
  const organizations = await getOrganizationDashboards(user.userId);
  const installUrl = getInstallUrl();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-[#8bb8ff] uppercase">
            Dashboard
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-white">
            Organizations
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
            Organization-level analytics for GitHub App installations on organization accounts, with
            role-based access (OWNER, ADMIN, VIEWER) and the per-repository sync queue.
          </p>
        </div>
        {installUrl && (
          <Button asChild variant="secondary" size="sm">
            <a href={installUrl} target="_blank" rel="noreferrer noopener">
              <Building2 className="size-3.5" />
              Install on an organization
            </a>
          </Button>
        )}
      </div>

      {organizations.length === 0 ? (
        <section className="card-surface rounded-2xl p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-[#6ea8ff]/10 text-[#9ec2ff]">
              <Building2 className="size-5" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-white">No organization dashboards yet</h2>
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-400">
                Install the RepoPulse GitHub App on a GitHub organization account (or ask an
                organization owner to add you as a member after they install it). Organization
                installations get their own dashboard here with aggregated traffic, member
                management and sync queue health.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {installUrl ? (
                  <Button asChild size="sm">
                    <a href={installUrl} target="_blank" rel="noreferrer noopener">
                      Install GitHub App
                    </a>
                  </Button>
                ) : (
                  <Button asChild size="sm" variant="secondary">
                    <Link href="/docs/github-app">GitHub App setup guide</Link>
                  </Button>
                )}
                <Button asChild size="sm" variant="ghost">
                  <Link href="/dashboard">Back to overview</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      ) : (
        organizations.map((org) => (
          <section key={org.id} className="card-surface rounded-2xl p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="grid size-8 place-items-center rounded-lg border border-white/10 bg-[#6ea8ff]/10 text-[#9ec2ff]">
                    <Building2 className="size-4" />
                  </span>
                  <h2 className="text-base font-semibold text-white">{org.accountLogin}</h2>
                  <Badge variant="secondary">Organization</Badge>
                  {org.suspended ? (
                    <Badge variant="warning">Suspended on GitHub</Badge>
                  ) : (
                    <Badge variant="success">Active</Badge>
                  )}
                  <Badge
                    variant={
                      org.role === "OWNER"
                        ? "warning"
                        : org.role === "ADMIN"
                          ? "success"
                          : "outline"
                    }
                  >
                    {org.role}
                  </Badge>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Installation <span className="font-mono">{org.installationId}</span> ·{" "}
                  {org.repoCount} repositories ({org.publicRepoCount} public) · {org.memberCount}{" "}
                  members
                  {org.lastSyncedAt ? ` · last synced ${formatDateTime(org.lastSyncedAt)}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {org.queue.deadLetters > 0 && (
                  <Badge variant="danger">{org.queue.deadLetters} dead-letter</Badge>
                )}
                {org.queue.retrying > 0 && (
                  <Badge variant="warning">{org.queue.retrying} retrying</Badge>
                )}
                {isArchiveConfigured() && <Badge variant="secondary">S3 archival on</Badge>}
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <OrgStat
                label="Lifetime views"
                value={formatNumber(org.totals.lifetimeViews, "en", true)}
                sub={`${formatNumber(org.totals.lifetimeClones, "en", true)} clones`}
                icon={Eye}
              />
              <OrgStat
                label="Views · last 30 days"
                value={formatNumber(org.totals.last30Views, "en", true)}
                sub={`${formatNumber(org.totals.last30Clones, "en", true)} clones`}
                icon={Eye}
              />
              <OrgStat
                label="Daily uniques (sum)"
                value={formatNumber(org.totals.lifetimeUniqueViews, "en", true)}
                sub="Not deduplicated across days"
                icon={Users}
              />
              <OrgStat
                label="Sync queue"
                value={`${org.queue.total} tracked`}
                sub={`${org.queue.dueRetries} due · ${org.queue.deadLetters} dead-letter · ${org.queue.succeeded} ok`}
                icon={org.queue.deadLetters > 0 ? AlertTriangle : Clock3}
              />
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
              <div>
                <h3 className="text-xs font-semibold tracking-wide text-slate-300 uppercase">
                  Repositories
                </h3>
                {org.repos.length === 0 ? (
                  <p className="mt-2 rounded-xl border border-dashed border-white/10 px-4 py-5 text-xs text-slate-500">
                    No repositories discovered yet. Run a sync after the GitHub App is installed.
                  </p>
                ) : (
                  <div className="mt-2 overflow-x-auto rounded-xl border border-white/[0.07]">
                    <table className="w-full min-w-[360px] border-collapse text-left text-xs">
                      <thead className="bg-white/[0.03] text-[10px] tracking-wide text-slate-500 uppercase">
                        <tr>
                          <th className="px-3 py-2 font-medium">Repository</th>
                          <th className="px-3 py-2 text-right font-medium">30d views</th>
                          <th className="px-3 py-2 text-right font-medium">Lifetime</th>
                          <th className="px-3 py-2 text-right font-medium">Stars</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {org.repos.slice(0, 8).map((repo) => (
                          <tr key={repo.id}>
                            <td className="px-3 py-2">
                              <span className="font-medium text-slate-200">{repo.name}</span>
                              {repo.isPublic && !repo.isPrivate && (
                                <span className="ml-1.5 text-[10px] text-emerald-400">public</span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-right font-mono text-slate-300">
                              {formatNumber(repo.last30Views, "en", true)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono text-slate-400">
                              {formatNumber(repo.lifetimeViews, "en", true)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono text-slate-400">
                              {formatNumber(repo.stars, "en", true)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div>
                <MembersManager
                  installationId={org.id}
                  initialMembers={org.members}
                  initialRole={org.role}
                  currentUserId={user.userId}
                />
                <QueuePanel installationId={org.id} />
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[10.5px] leading-relaxed text-slate-500">
                  <GitFork className="mt-0.5 size-3 shrink-0" />
                  OWNER manages admins and can disconnect the installation. ADMIN can sync, toggle
                  public analytics and manage viewers. VIEWER has read-only dashboard access.
                </div>
              </div>
            </div>
          </section>
        ))
      )}
    </div>
  );
}

function OrgStat({
  label,
  value,
  sub,
  icon: Icon,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-black/20 px-3.5 py-3">
      <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-slate-500">
        <Icon className="size-3.5 text-[#9ec2ff]" />
        {label}
      </div>
      <div className="mt-1.5 text-xl font-semibold tracking-tight text-white">{value}</div>
      <div className="mt-0.5 truncate text-[10.5px] text-slate-500">{sub}</div>
    </div>
  );
}
