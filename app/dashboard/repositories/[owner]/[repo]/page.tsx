import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  GitFork,
  Globe,
  History,
  Lock,
  Star,
  Users,
  XCircle,
} from "lucide-react";
import { StatCard, type StatDelta } from "@/components/dashboard/stat-card";
import { DateRangeTabs } from "@/components/dashboard/date-range-tabs";
import { TrafficChart } from "@/components/dashboard/traffic-chart";
import { SyncButton } from "@/components/dashboard/sync-button";
import { PrivacyToggle } from "@/components/dashboard/privacy-toggle";
import { CopyButton } from "@/components/copy-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getDashboardUser } from "@/lib/api-auth";
import { getRepositoryDetail } from "@/lib/analytics/queries";
import { formatDateTime, formatLongDate, formatNumber } from "@/lib/format";
import { getRequestBaseUrl } from "@/lib/url";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ owner: string; repo: string }>;
}): Promise<Metadata> {
  const { owner, repo } = await params;
  return { title: `${decodeURIComponent(owner)}/${decodeURIComponent(repo)} · Dashboard` };
}

function percentDelta(current: number, previous: number): StatDelta {
  if (previous <= 0) {
    return { direction: current > 0 ? "new" : "flat", percent: null };
  }
  const percent = ((current - previous) / previous) * 100;
  return {
    direction: Math.abs(percent) < 0.05 ? "flat" : percent > 0 ? "up" : "down",
    percent,
  };
}

export default async function RepositoryDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ owner: string; repo: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { owner: ownerParam, repo: repoParam } = await params;
  const query = await searchParams;
  const owner = decodeURIComponent(ownerParam);
  const repoName = decodeURIComponent(repoParam);
  const user = await getDashboardUser();
  if (!user) return null;

  const daysParam = typeof query.days === "string" ? query.days : undefined;
  const detail = await getRepositoryDetail(user.userId, owner, repoName, daysParam);
  if (!detail) notFound();

  const baseUrl = (await getRequestBaseUrl()).replace(/\/+$/, "");
  const { repo } = detail;
  const isPublicCardEligible = !repo.isPrivate && repo.isPublic;
  const basePath = `/dashboard/repositories/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}`;
  const publicRepoUrl = `${baseUrl}/api/repo?username=${encodeURIComponent(repo.owner)}&repo=${encodeURIComponent(repo.name)}&theme=github-dark`;
  const publicGraphUrl = `${baseUrl}/api/graph?username=${encodeURIComponent(repo.owner)}&repo=${encodeURIComponent(repo.name)}&period=${detail.days}&theme=github-dark`;
  const markdownSnippet = `[![RepoPulse](${publicRepoUrl})](${baseUrl})`;
  const notSynced = repo.lastSyncedAt === null;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/dashboard?days=${detail.days}`}
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="size-3.5" />
          Back to overview
        </Link>
      </div>

      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-[-0.025em] text-white">
              {repo.fullName}
            </h1>
            {repo.isPrivate ? (
              <Badge variant="secondary">
                <Lock className="size-3" /> Private
              </Badge>
            ) : (
              <Badge variant="outline">Public</Badge>
            )}
            {repo.hasPublicSnapshot ? (
              <Badge variant="success">Public analytics on</Badge>
            ) : (
              <Badge variant="secondary">Not on public cards</Badge>
            )}
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
            {repo.description || "No description provided on GitHub."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeTabs days={detail.days} basePath={basePath} />
          <SyncButton installationId={repo.installationRecordId} />
          <Button asChild variant="secondary" size="sm">
            <a href={`/api/export?days=${detail.days}&repo=${encodeURIComponent(repo.id)}`}>
              <Download className="size-3.5" />
              CSV
            </a>
          </Button>
          {repo.htmlUrl && (
            <Button asChild variant="ghost" size="sm">
              <a href={repo.htmlUrl} target="_blank" rel="noreferrer noopener">
                View on GitHub
              </a>
            </Button>
          )}
        </div>
      </div>

      {notSynced && (
        <div className="rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] p-4 text-sm text-amber-100">
          <div className="font-medium">This repository has not been synced yet.</div>
          <p className="mt-1 text-xs leading-relaxed text-amber-200/80">
            Press <span className="font-semibold">Sync now</span> to collect GitHub&apos;s rolling
            14-day views, clones, referrers and popular paths. Historical data before the first sync
            cannot be recovered from GitHub.
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={`Views · last ${detail.days} days`}
          value={formatNumber(detail.totals.range.views, "en", true)}
          icon={Eye}
          accent="blue"
          delta={{
            direction: detail.totals.growth.views.direction,
            percent: detail.totals.growth.views.changePercent,
          }}
          sub={`Lifetime ${formatNumber(detail.totals.lifetime.views, "en", false)}`}
        />
        <StatCard
          label="Daily uniques (sum)"
          value={formatNumber(detail.totals.range.uniqueViews, "en", true)}
          icon={Users}
          accent="cyan"
          delta={percentDelta(detail.totals.range.uniqueViews, detail.totals.previous.uniqueViews)}
          sub="Daily uniques summed, not deduplicated"
        />
        <StatCard
          label={`Clones · last ${detail.days} days`}
          value={formatNumber(detail.totals.range.clones, "en", true)}
          icon={GitFork}
          accent="violet"
          delta={{
            direction: detail.totals.growth.clones.direction,
            percent: detail.totals.growth.clones.changePercent,
          }}
          sub={`Lifetime ${formatNumber(detail.totals.lifetime.clones, "en", false)}`}
        />
        <StatCard
          label="Clone uniques (sum)"
          value={formatNumber(detail.totals.range.uniqueClones, "en", true)}
          icon={Activity}
          accent="emerald"
          delta={percentDelta(
            detail.totals.range.uniqueClones,
            detail.totals.previous.uniqueClones,
          )}
          sub="Daily clone uniques summed"
        />
      </div>

      {detail.totals.growth.views.partial && (
        <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-xs leading-relaxed text-amber-200">
          <span className="font-semibold">Partial history:</span> collection for this repository
          began inside the selected range. Growth percentages compare only collected days and may
          not represent a full period.
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <section className="card-surface rounded-2xl p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Daily traffic</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Views and clones · last {detail.days} days
                {detail.totals.lifetime.since
                  ? ` · collected since ${formatLongDate(detail.totals.lifetime.since, "en")}`
                  : ""}
              </p>
            </div>
            <Badge variant="secondary">{detail.totals.lifetime.days} days collected</Badge>
          </div>
          <TrafficChart series={detail.series} height={300} />
        </section>

        <div className="space-y-4">
          <section className="card-surface rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-white">Public card &amp; privacy</h2>
            <p className="mt-0.5 mb-4 text-xs text-slate-500">
              Explicit opt-in controls whether this repository appears in public README cards.
            </p>
            <PrivacyToggle
              repositoryId={repo.id}
              initialPublic={repo.isPublic}
              isPrivate={repo.isPrivate}
            />
            {isPublicCardEligible ? (
              <div className="mt-4 space-y-2.5">
                <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-black/30 p-3">
                  <code className="min-w-0 flex-1 font-mono text-[10.5px] leading-relaxed break-all text-slate-300">
                    {markdownSnippet}
                  </code>
                  <CopyButton
                    text={markdownSnippet}
                    iconOnly
                    label="Copy repository card Markdown"
                    copiedLabel="Copied"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="ghost" size="sm">
                    <a href={publicRepoUrl} target="_blank" rel="noreferrer noopener">
                      Open repo card SVG
                    </a>
                  </Button>
                  <Button asChild variant="ghost" size="sm">
                    <a href={publicGraphUrl} target="_blank" rel="noreferrer noopener">
                      Open graph SVG
                    </a>
                  </Button>
                </div>
              </div>
            ) : (
              <p className="mt-4 rounded-xl border border-dashed border-white/10 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500">
                {repo.isPrivate
                  ? "Private repositories stay private. Their analytics are visible only in this dashboard."
                  : "Enable public README analytics above to embed this repository's traffic card. Guest mode still shows public star/fork data from GitHub."}
              </p>
            )}
          </section>

          <section className="card-surface rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-white">Repository snapshot</h2>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3.5 text-xs">
              <div>
                <dt className="text-slate-500">Stars</dt>
                <dd className="mt-0.5 flex items-center gap-1.5 font-mono text-sm font-semibold text-slate-100">
                  <Star className="size-3.5 text-amber-300" />
                  {formatNumber(repo.stars, "en", false)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Forks</dt>
                <dd className="mt-0.5 flex items-center gap-1.5 font-mono text-sm font-semibold text-slate-100">
                  <GitFork className="size-3.5 text-[#b18cff]" />
                  {formatNumber(repo.forks, "en", false)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Watchers</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-100">
                  {formatNumber(repo.watchers, "en", false)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Open issues</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-100">
                  {formatNumber(repo.openIssues, "en", false)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Primary language</dt>
                <dd className="mt-0.5 text-slate-200">{repo.language ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Collection started</dt>
                <dd className="mt-0.5 text-slate-200">
                  {detail.totals.lifetime.since
                    ? formatLongDate(detail.totals.lifetime.since, "en")
                    : "—"}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">Last sync</dt>
                <dd className="mt-0.5 flex items-center gap-1.5 text-slate-200">
                  <Clock className="size-3.5 text-slate-500" />
                  {repo.lastSyncedAt ? formatDateTime(repo.lastSyncedAt) : "Never synced"}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card-surface rounded-2xl p-5">
          <div className="mb-4 flex items-start gap-2.5">
            <span className="mt-0.5 grid size-8 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-[#9ec2ff]">
              <Globe className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-white">Traffic sources</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {detail.referrerSnapshotDate
                  ? `Latest 14-day snapshot · ${detail.referrerSnapshotDate}`
                  : "Latest 14-day snapshot"}
              </p>
            </div>
          </div>
          {detail.referrers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-slate-500">
              No referring sites recorded yet. GitHub returns up to 10 referrers for the latest
              14-day window.
            </p>
          ) : (
            <ul className="space-y-3.5">
              {detail.referrers.map((row) => {
                const max = Math.max(1, ...detail.referrers.map((item) => item.count));
                return (
                  <li key={row.referrer} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="truncate text-slate-200">{row.referrer}</span>
                      <span className="shrink-0 font-mono text-slate-400">
                        {formatNumber(row.count, "en", true)} /{" "}
                        {formatNumber(row.uniques, "en", true)}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#6ea8ff] to-[#b583ff]"
                        style={{ width: `${Math.max(2, (row.count / max) * 100)}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card-surface rounded-2xl p-5">
          <div className="mb-4 flex items-start gap-2.5">
            <span className="mt-0.5 grid size-8 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-[#9ec2ff]">
              <History className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-white">Popular content</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {detail.pathSnapshotDate
                  ? `Latest 14-day snapshot · ${detail.pathSnapshotDate}`
                  : "Latest 14-day snapshot"}
              </p>
            </div>
          </div>
          {detail.paths.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-slate-500">
              No popular content paths recorded yet. GitHub returns up to 10 paths for the latest
              14-day window.
            </p>
          ) : (
            <ul className="space-y-3">
              {detail.paths.map((row) => (
                <li key={row.path} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-slate-200">
                      {row.title || row.path}
                    </div>
                    <div className="truncate font-mono text-[10.5px] text-slate-500">
                      {row.path}
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono text-[11px] text-slate-400">
                    {formatNumber(row.count, "en", true)}
                    <div className="text-[10px] text-slate-600">
                      {formatNumber(row.uniques, "en", true)} unique
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {detail.logs.length > 0 && (
        <section className="card-surface rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-white">Recent sync log</h2>
          <ul className="mt-3 space-y-1.5">
            {detail.logs.map((log) => (
              <li
                key={log.id}
                className="flex items-start gap-2.5 rounded-lg bg-white/[0.02] px-3 py-2 text-[11.5px]"
              >
                {log.level === "error" ? (
                  <XCircle className="mt-0.5 size-3.5 shrink-0 text-red-400" />
                ) : (
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-400" />
                )}
                <span className="min-w-0 flex-1 text-slate-300">{log.message}</span>
                <span className="shrink-0 font-mono text-[10px] text-slate-600">
                  {formatDateTime(log.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
