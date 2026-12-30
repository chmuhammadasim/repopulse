import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  GitFork,
  Globe,
  Lock,
  Plug,
  RefreshCw,
  Server,
  Users,
  XCircle,
} from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { DateRangeTabs } from "@/components/dashboard/date-range-tabs";
import { TrafficChart } from "@/components/dashboard/traffic-chart";
import { SyncButton } from "@/components/dashboard/sync-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getDashboardUser } from "@/lib/api-auth";
import { getDashboardData } from "@/lib/analytics/queries";
import { compactNumber, formatDateTime, formatNumber } from "@/lib/format";
import { getInstallUrl } from "@/lib/github/app";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Analytics dashboard",
};

function statusVariant(status: string): "success" | "warning" | "danger" | "secondary" {
  if (status === "SUCCESS") return "success";
  if (status === "PARTIAL" || status === "RUNNING") return "warning";
  if (status === "FAILED") return "danger";
  return "secondary";
}

export default async function DashboardOverviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const user = await getDashboardUser();
  if (!user) return null;
  const daysParam = typeof params.days === "string" ? params.days : undefined;
  const data = await getDashboardData(user.userId, daysParam);
  const installUrl = getInstallUrl();
  const justInstalled = params.installed === "1";
  const installedRepos = typeof params.repos === "string" ? params.repos : null;

  const maxTopViews = Math.max(1, ...data.topRepos.map((repo) => repo.views));
  const rangeLabel = `Last ${data.days} days`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-[#8bb8ff] uppercase">
            Dashboard
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-white">
            Analytics overview
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Lifetime traffic preserved beyond GitHub&apos;s 14-day window, scoped to your connected
            repositories.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeTabs days={data.days} basePath="/dashboard" />
          <Button asChild variant="secondary" size="sm">
            <a href={`/api/export?days=${data.days}`}>
              <Download className="size-3.5" />
              Export CSV
            </a>
          </Button>
        </div>
      </div>

      {justInstalled && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.07] p-4 text-sm text-emerald-100">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-300" />
          <div>
            <div className="font-medium">GitHub App connected.</div>
            <p className="mt-0.5 text-xs leading-relaxed text-emerald-200/80">
              {installedRepos && Number(installedRepos) > 0
                ? `${installedRepos} repositories discovered. Run a sync to collect GitHub's rolling 14-day traffic.`
                : "Installation linked. Run a sync to discover repositories and collect traffic."}{" "}
              Connected repositories stay private until you opt them in on their detail page.
            </p>
          </div>
        </div>
      )}

      {!data.hasInstallations ? (
        <Onboarding installUrl={installUrl} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={`Views · ${rangeLabel.toLowerCase()}`}
              value={formatNumber(data.totals.rangeViews, "en", true)}
              icon={Eye}
              accent="blue"
              delta={{
                direction: data.totals.viewsDirection,
                percent: data.totals.viewsGrowthPercent,
              }}
              sub={`Lifetime ${formatNumber(data.totals.lifetimeViews, "en", false)}`}
            />
            <StatCard
              label="Daily uniques (sum)"
              value={formatNumber(data.totals.rangeUniqueViews, "en", true)}
              icon={Users}
              accent="cyan"
              delta={{
                direction:
                  data.totals.previousUniqueViews === 0
                    ? data.totals.rangeUniqueViews > 0
                      ? "new"
                      : "flat"
                    : ((data.totals.rangeUniqueViews - data.totals.previousUniqueViews) /
                          data.totals.previousUniqueViews) *
                          100 >
                        0
                      ? "up"
                      : ((data.totals.rangeUniqueViews - data.totals.previousUniqueViews) /
                            data.totals.previousUniqueViews) *
                            100 <
                          0
                        ? "down"
                        : "flat",
                percent:
                  data.totals.previousUniqueViews > 0
                    ? ((data.totals.rangeUniqueViews - data.totals.previousUniqueViews) /
                        data.totals.previousUniqueViews) *
                      100
                    : null,
              }}
              sub="Not deduplicated across days"
            />
            <StatCard
              label={`Clones · ${rangeLabel.toLowerCase()}`}
              value={formatNumber(data.totals.rangeClones, "en", true)}
              icon={GitFork}
              accent="violet"
              delta={{
                direction: data.totals.clonesDirection,
                percent: data.totals.clonesGrowthPercent,
              }}
              sub={`Lifetime ${formatNumber(data.totals.lifetimeClones, "en", false)}`}
            />
            <StatCard
              label="Clone uniques (sum)"
              value={formatNumber(data.totals.rangeUniqueClones, "en", true)}
              icon={Activity}
              accent="emerald"
              sub="Daily clone uniques, summed"
            />
          </div>

          {data.totals.partial && (
            <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-xs leading-relaxed text-amber-200">
              <span className="font-semibold">Partial history:</span> collection began inside this
              date range, so period-over-period comparisons only include days that were collected.
              Missing days are never estimated.
            </div>
          )}

          <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
            <section className="card-surface rounded-2xl p-5">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white">Views &amp; clones over time</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {data.rangeStart} → {data.rangeEnd} · {data.totals.daysWithData} days with
                    recorded traffic
                  </p>
                </div>
                <Badge variant="secondary">{data.totals.streakDays} day view streak</Badge>
              </div>
              <TrafficChart series={data.series} height={290} />
            </section>

            <section className="card-surface rounded-2xl p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-white">Top repositories</h2>
                  <p className="mt-0.5 text-xs text-slate-500">By views in the selected range</p>
                </div>
                <Badge variant="secondary">{data.totals.reposCount} repos</Badge>
              </div>
              {data.topRepos.length === 0 || data.topRepos.every((repo) => repo.views === 0) ? (
                <div className="flex h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-white/10 px-5 text-center">
                  <RefreshCw className="size-5 text-slate-600" />
                  <p className="mt-3 text-sm font-medium text-slate-300">
                    No traffic in this range yet
                  </p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
                    Run a sync to collect GitHub&apos;s rolling 14-day views and clones. New days
                    are appended permanently.
                  </p>
                  {data.installations[0] && (
                    <div className="mt-4">
                      <SyncButton installationId={data.installations[0].id} />
                    </div>
                  )}
                </div>
              ) : (
                <ol className="space-y-3.5">
                  {data.topRepos.map((repo, index) => {
                    const fullName = repo.fullName;
                    const [owner, name] = fullName.split("/");
                    return (
                      <li key={repo.id}>
                        <Link
                          href={`/dashboard/repositories/${encodeURIComponent(owner ?? "")}/${encodeURIComponent(name ?? repo.name)}?days=${data.days}`}
                          className="group block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-slate-200 group-hover:text-white">
                              <span className="font-mono text-[10px] text-slate-600">
                                {String(index + 1).padStart(2, "0")}
                              </span>
                              <span className="truncate">{repo.name}</span>
                            </span>
                            <span className="shrink-0 font-mono text-xs font-semibold text-slate-200">
                              {compactNumber(repo.views)}
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#6ea8ff] to-[#b583ff]"
                              style={{ width: `${Math.max(2, (repo.views / maxTopViews) * 100)}%` }}
                            />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-slate-500">
                            <span>Lifetime {compactNumber(repo.lifetimeViews)} views</span>
                            <span>{compactNumber(repo.clones)} clones in range</span>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ListPanel
              title="Traffic sources"
              subtitle={
                data.referrerSnapshotDate
                  ? `Latest 14-day snapshot · ${data.referrerSnapshotDate}`
                  : "Latest 14-day snapshot"
              }
              icon={Globe}
              empty="No referring sites recorded yet. Referrer data appears after a sync collects GitHub's popular referrers endpoint."
            >
              {data.referrers.map((row, index) => {
                const max = Math.max(1, ...data.referrers.map((item) => item.count));
                const colors = ["bg-[#6ea8ff]", "bg-cyan-400", "bg-violet-400", "bg-emerald-400"];
                return (
                  <li key={row.referrer} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="truncate text-slate-200">{row.referrer}</span>
                      <span className="shrink-0 font-mono text-slate-400">
                        {compactNumber(row.count)} / {compactNumber(row.uniques)}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className={cn("h-full rounded-full", colors[index % colors.length])}
                        style={{ width: `${Math.max(2, (row.count / max) * 100)}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ListPanel>

            <ListPanel
              title="Popular content"
              subtitle={
                data.pathSnapshotDate
                  ? `Latest 14-day snapshot · ${data.pathSnapshotDate}`
                  : "Latest 14-day snapshot"
              }
              icon={Activity}
              empty="No popular content paths recorded yet. Path data appears after a sync collects GitHub's popular paths endpoint."
            >
              {data.paths.map((row) => (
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
                    {compactNumber(row.count)}
                    <div className="text-[10px] text-slate-600">
                      {compactNumber(row.uniques)} unique
                    </div>
                  </div>
                </li>
              ))}
            </ListPanel>
          </div>

          {/* Repositories table */}
          <section className="card-surface overflow-hidden rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-white">Connected repositories</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {data.totals.reposCount} repositories · {data.totals.publicReposCount} opted in to
                  public analytics · {data.totals.syncedReposCount} synced
                </p>
              </div>
              <Badge variant="secondary">
                {data.totals.syncedReposCount}/{data.totals.reposCount} synced
              </Badge>
            </div>
            <div className="scrollbar-slim overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-y border-white/[0.07] bg-white/[0.02] text-[10.5px] tracking-wide text-slate-500 uppercase">
                    <th className="px-5 py-2.5 font-medium">Repository</th>
                    <th className="px-4 py-2.5 font-medium">Visibility</th>
                    <th className="px-4 py-2.5 font-medium">Public card</th>
                    <th className="px-4 py-2.5 text-right font-medium">Views ({data.days}d)</th>
                    <th className="px-4 py-2.5 text-right font-medium">Lifetime views</th>
                    <th className="px-4 py-2.5 font-medium">Last sync</th>
                    <th className="px-5 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {data.repos.map((repo) => (
                    <tr
                      key={repo.id}
                      className="border-b border-white/[0.05] last:border-0 hover:bg-white/[0.02]"
                    >
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-100">{repo.fullName}</div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-slate-500">
                          {repo.language ?? "Unknown language"}
                          {repo.since && <span>· collected since {repo.since}</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {repo.isPrivate ? (
                          <Badge variant="secondary">
                            <Lock className="size-3" /> Private
                          </Badge>
                        ) : (
                          <Badge variant="outline">Public</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {repo.isPrivate ? (
                          <span className="text-[11px] text-slate-500">Not eligible</span>
                        ) : repo.isPublic ? (
                          <Badge variant="success">Opted in</Badge>
                        ) : (
                          <Badge variant="secondary">Off</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-200">
                        {formatNumber(repo.rangeViews, "en", true)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-400">
                        {formatNumber(repo.lifetimeViews, "en", true)}
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-400">
                        {repo.lastSyncedAt ? formatDateTime(repo.lastSyncedAt) : "Never"}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Link
                          href={`/dashboard/repositories/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}?days=${data.days}`}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#8bb8ff] hover:bg-white/[0.05]"
                        >
                          Open <ArrowRight className="size-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Sync health */}
          <section className="card-surface rounded-2xl p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Sync health</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Collection is idempotent and lock-protected. Schedule it at least daily.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                <Clock className="size-3.5" />
                {data.scheduledJob
                  ? `Last scheduled run: ${formatDateTime(data.scheduledJob.startedAt)}`
                  : "No scheduled sync recorded yet"}
                {data.scheduledJob && (
                  <Badge variant={statusVariant(data.scheduledJob.status)}>
                    {data.scheduledJob.status}
                  </Badge>
                )}
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {data.installations.map((installation) => (
                <div
                  key={installation.id}
                  className="rounded-xl border border-white/[0.08] bg-black/20 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-100">
                      {installation.accountLogin}
                    </span>
                    {installation.suspended ? (
                      <Badge variant="warning">Suspended</Badge>
                    ) : (
                      <Badge variant="secondary">{installation.accountType}</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {installation.repoCount} repositories ·{" "}
                    {installation.lastSyncedAt
                      ? `synced ${formatDateTime(installation.lastSyncedAt)}`
                      : "never synced"}
                  </p>
                  <div className="mt-3">
                    <SyncButton installationId={installation.id} />
                  </div>
                </div>
              ))}
            </div>

            {data.syncLogs.length > 0 && (
              <div className="mt-5">
                <h3 className="text-[11px] font-semibold tracking-[0.12em] text-slate-500 uppercase">
                  Recent sync log
                </h3>
                <ul className="mt-2.5 space-y-1.5">
                  {data.syncLogs.slice(0, 6).map((log) => (
                    <li
                      key={log.id}
                      className="flex items-start gap-2.5 rounded-lg bg-white/[0.02] px-3 py-2 text-[11.5px]"
                    >
                      {log.level === "error" ? (
                        <XCircle className="mt-0.5 size-3.5 shrink-0 text-red-400" />
                      ) : log.level === "warn" ? (
                        <Server className="mt-0.5 size-3.5 shrink-0 text-amber-300" />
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
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function ListPanel({
  title,
  subtitle,
  icon: Icon,
  empty,
  children,
}: {
  title: string;
  subtitle: string;
  icon: typeof Globe;
  empty: string;
  children: React.ReactNode;
}) {
  const items = Array.isArray(children) ? children : children ? [children] : [];
  const hasItems = items.flat().filter(Boolean).length > 0;
  return (
    <section className="card-surface rounded-2xl p-5">
      <div className="mb-4 flex items-start gap-2.5">
        <span className="mt-0.5 grid size-8 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-[#9ec2ff]">
          <Icon className="size-4" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
        </div>
      </div>
      {hasItems ? (
        <ul className="space-y-3.5">{children}</ul>
      ) : (
        <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs leading-relaxed text-slate-500">
          {empty}
        </p>
      )}
    </section>
  );
}

function Onboarding({ installUrl }: { installUrl: string | null }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
      <div className="card-surface rounded-2xl p-6 sm:p-8">
        <span className="grid size-11 place-items-center rounded-xl border border-white/10 bg-[#6ea8ff]/10 text-[#9ec2ff]">
          <Plug className="size-5" />
        </span>
        <h2 className="mt-5 text-xl font-semibold tracking-tight text-white">
          Connect your repositories
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Install the read-only GitHub App to discover repositories and start collecting traffic.
          RepoPulse only receives Administration: Read and Metadata: Read — no code access, no write
          permissions.
        </p>
        <div className="mt-6 grid gap-3">
          {[
            {
              n: 1,
              title: "Install the GitHub App",
              body: "Choose the repositories you want to analyze. You can change the selection on GitHub at any time.",
            },
            {
              n: 2,
              title: "Run the first sync",
              body: "GitHub's rolling 14-day views, clones, referrers and popular paths are stored as permanent daily rows.",
            },
            {
              n: 3,
              title: "Opt in public repositories",
              body: "Connected repositories are private by default. Toggle public analytics on only the public repos you want on README cards.",
            },
          ].map((step) => (
            <div
              key={step.n}
              className="flex gap-3 rounded-xl border border-white/[0.08] bg-black/20 p-3.5"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-md bg-gradient-to-br from-[#6ea8ff] to-[#b583ff] font-mono text-[11px] font-bold text-[#05070d]">
                {step.n}
              </span>
              <div>
                <div className="text-[13px] font-medium text-slate-100">{step.title}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{step.body}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          {installUrl ? (
            <Button asChild size="lg">
              <a href={installUrl} target="_blank" rel="noreferrer noopener">
                <Plug className="size-4" />
                Connect with GitHub
              </a>
            </Button>
          ) : (
            <Button asChild size="lg" variant="secondary">
              <Link href="/docs/github-app">GitHub App setup guide</Link>
            </Button>
          )}
          <Button asChild size="lg" variant="ghost">
            <Link href="/docs/connected-analytics">How collection works</Link>
          </Button>
        </div>
      </div>
      <div className="card-surface rounded-2xl p-6">
        <h3 className="text-sm font-semibold text-white">What you unlock</h3>
        <ul className="mt-4 space-y-3 text-[13px] text-slate-300">
          {[
            "Lifetime views and clones kept beyond GitHub's 14-day window",
            "Daily unique visitor counts, clearly labeled as summed daily uniques",
            "Traffic graphs, growth comparisons, weekly recaps and heatmaps",
            "Referring sites and popular content from the latest 14-day snapshot",
            "Embeddable cards that update from sanitized snapshots — never raw data",
          ].map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" />
              {item}
            </li>
          ))}
        </ul>
        <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4 text-xs leading-relaxed text-slate-400">
          <span className="font-medium text-slate-200">Already installed on GitHub?</span> The
          installation is linked automatically when the setup callback redirects here after install.
          If it is not listed, check that you were signed in when installing, or disconnect and
          reinstall from this dashboard.
        </div>
      </div>
    </div>
  );
}
