import { formatLongDate } from "@/lib/format";
import { t } from "@/lib/i18n";
import type {
  MetricValue,
  PathEntry,
  PublicRepoSummary,
  ReferrerEntry,
  RepoAnalytics,
} from "@/lib/analytics/types";
import {
  emptyState,
  escapeXml,
  faintOf,
  finalHeight,
  fitText,
  fmt,
  footer,
  frame,
  header,
  iconSvg,
  mutedOf,
  progressBar,
  text,
  trackOf,
  widthOf,
  withAlpha,
  type RenderOptions,
} from "@/lib/svg/core";

const ROW_COLORS = (o: RenderOptions) => [
  o.theme.title,
  o.theme.accent2,
  o.theme.accent3,
  o.theme.accent,
];

function metricTitle(o: RenderOptions, metric: MetricValue): string {
  switch (metric) {
    case "clones":
      return t(o.locale, "mostCloned");
    case "stars":
      return t(o.locale, "mostStarred");
    case "forks":
      return t(o.locale, "mostForked");
    case "views":
    default:
      return t(o.locale, "mostVisited");
  }
}

function metricLabel(o: RenderOptions, metric: MetricValue): string {
  switch (metric) {
    case "clones":
      return t(o.locale, "clones");
    case "stars":
      return t(o.locale, "stars");
    case "forks":
      return t(o.locale, "forks");
    case "views":
    default:
      return t(o.locale, "views");
  }
}

function rollingFooter(o: RenderOptions, isDemo: boolean): string {
  return `${t(o.locale, "rolling14")} · ${isDemo ? `${t(o.locale, "demoData")} · ` : ""}${t(o.locale, "connectedData")}`;
}

export interface TopReposInput {
  connected?: RepoAnalytics[];
  publicRepos?: PublicRepoSummary[];
  owner: string;
}

export function renderTopReposCard(input: TopReposInput, o: RenderOptions): string {
  const theme = o.theme;
  const pad = 24;
  const W = widthOf(o, 520);
  const connected = input.connected ?? [];
  const metric: MetricValue = o.metric ?? (connected.length > 0 ? "views" : "stars");
  const connectedMetric = metric === "views" || metric === "clones";
  const publicRepos = input.publicRepos ?? [];
  const isDemo =
    connectedMetric && connected.length > 0 && connected.every((item) => item.snapshot.isDemo);
  const colors = ROW_COLORS(o);

  if (connectedMetric && connected.length === 0) {
    return emptyState(o, {
      width: W,
      height: 220,
      title: t(o.locale, "noPublicData"),
      message: t(o.locale, "noTrafficBody"),
      icon: "lock",
    });
  }

  let rows: Array<{ name: string; value: number; fullName: string }> = [];
  if (connectedMetric) {
    rows = connected
      .map((item) => ({
        name: item.name,
        fullName: item.fullName,
        value: metric === "clones" ? item.snapshot.lifetime.clones : item.snapshot.lifetime.views,
      }))
      .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  } else if (publicRepos.length > 0) {
    rows = publicRepos
      .map((repo) => ({
        name: repo.name,
        fullName: repo.fullName,
        value: metric === "forks" ? repo.forks : repo.stars,
      }))
      .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  } else if (connected.length > 0) {
    rows = connected
      .map((item) => ({
        name: item.name,
        fullName: item.fullName,
        value: metric === "forks" ? item.snapshot.forks : item.snapshot.stars,
      }))
      .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  }
  rows = rows.slice(0, o.limit);

  if (rows.length === 0) {
    return emptyState(o, {
      width: W,
      height: 210,
      title: t(o.locale, "topRepos"),
      message: t(o.locale, "noPublicDataBody"),
      icon: "repo",
    });
  }

  const rowH = 36;
  const rowsTop = 74;
  const naturalH = rowsTop + rows.length * rowH + 32;
  const H = finalHeight(o, naturalH);
  const maxValue = Math.max(1, ...rows.map((row) => row.value));
  const dataLabel = connectedMetric
    ? `${t(o.locale, "allTime")} · ${isDemo ? `${t(o.locale, "demoData")} · ` : ""}${t(o.locale, "connectedData")}`
    : t(o.locale, "publicData");

  let body = header(o, {
    title: o.title ?? metricTitle(o, metric),
    subtitle: `@${input.owner} · ${metricLabel(o, metric)} · ${connectedMetric ? t(o.locale, "allTime") : t(o.locale, "publicData")}`,
    width: W,
    pad,
    rightLabel: isDemo ? t(o.locale, "demoData") : undefined,
    rightFill: isDemo ? withAlpha(theme.accent3, 0.12) : undefined,
    rightText: isDemo ? theme.accent3 : undefined,
  });

  const valueW = 64;
  const nameX = pad + 26;
  const nameW = W - pad * 2 - 26 - valueW - 8;
  const barW = W - pad * 2 - 26 - valueW;
  rows.forEach((row, index) => {
    const y = rowsTop + index * rowH;
    const color = colors[index % colors.length]!;
    body += `<g class="rp-fade ${index === 1 ? "rp-d1" : index >= 2 ? "rp-d2" : ""}">`;
    body += text(pad, y + 12, String(index + 1).padStart(2, "0"), {
      size: 9.5,
      fill: faintOf(theme),
      mono: true,
      weight: 600,
    });
    body += text(nameX, y + 12, fitText(row.name, nameW, 11.5), {
      size: 11.5,
      weight: 600,
      fill: theme.text,
    });
    body += `<title>${escapeXml(`${row.fullName}: ${row.value} ${metricLabel(o, metric)}`)}</title>`;
    body += progressBar(
      nameX,
      y + 19,
      barW,
      6,
      (row.value / maxValue) * 100,
      color,
      trackOf(theme),
    );
    body += text(W - pad, y + 13, fmt(o, row.value), {
      size: 10.5,
      weight: 700,
      fill: theme.text,
      anchor: "end",
      mono: true,
    });
    body += `</g>`;
  });

  body += footer(o, { width: W, height: H, left: dataLabel, pad });
  return frame(o, {
    width: W,
    height: H,
    label: `${metricTitle(o, metric)} for ${input.owner}`,
    body,
  });
}

export function renderReferrersCard(
  entries: ReferrerEntry[],
  o: RenderOptions,
  scope: string,
  isDemo = false,
): string {
  const theme = o.theme;
  const pad = 24;
  const W = widthOf(o, 540);
  if (entries.length === 0) {
    return emptyState(o, {
      width: W,
      height: 210,
      title: o.title ?? t(o.locale, "trafficSources"),
      message: t(o.locale, "noReferrers"),
      icon: "link",
    });
  }
  const rows = entries.slice(0, o.limit);
  const rowH = 32;
  const rowsTop = 92;
  const naturalH = rowsTop + rows.length * rowH + 30;
  const H = finalHeight(o, naturalH);
  const max = Math.max(1, ...rows.map((row) => row.count));
  const colors3 = [theme.title, theme.accent3, theme.accent2, theme.accent];

  let body = header(o, {
    title: o.title ?? t(o.locale, "trafficSources"),
    subtitle: `${scope} · ${t(o.locale, "rolling14")}`,
    width: W,
    pad,
    rightLabel: isDemo ? t(o.locale, "demoData") : t(o.locale, "connected"),
    rightFill: isDemo ? withAlpha(theme.accent3, 0.12) : undefined,
    rightText: isDemo ? theme.accent3 : undefined,
  });

  const valueW = 108;
  const nameX = pad + 22;
  const barW = W - pad * 2 - 22 - valueW - 10;
  body += `<g class="rp-fade rp-d1">`;
  body += text(nameX, 78, t(o.locale, "source"), { size: 8.5, fill: faintOf(theme), weight: 600 });
  body += text(W - pad, 78, `${t(o.locale, "count")} / ${t(o.locale, "unique")}`, {
    size: 8.5,
    fill: faintOf(theme),
    weight: 600,
    anchor: "end",
  });
  body += `</g>`;
  rows.forEach((row, index) => {
    const y = rowsTop + index * rowH;
    const color = colors3[index % colors3.length]!;
    const host = row.referrer.replace(/^https?:\/\//i, "");
    body += `<g class="rp-fade ${index === 1 ? "rp-d1" : index >= 2 ? "rp-d2" : ""}">`;
    body += `<circle cx="${pad + 7}" cy="${y + 8}" r="7" fill="${withAlpha(color, 0.16)}"/>`;
    body += iconSvg("globe", pad + 2.5, y + 3.5, 9, color, 2.2);
    body += text(nameX, y + 11, fitText(host, Math.max(60, barW - 8), 10.5), {
      size: 10.5,
      weight: 600,
      fill: theme.text,
    });
    body += progressBar(
      nameX,
      y + 17,
      Math.max(40, barW),
      5,
      (row.count / max) * 100,
      color,
      trackOf(theme),
    );
    body += text(
      W - pad,
      y + 11,
      fitText(`${fmt(o, row.count)} / ${fmt(o, row.uniques)}`, valueW, 9.5),
      {
        size: 9.5,
        fill: mutedOf(theme),
        anchor: "end",
        mono: true,
      },
    );
    body += `<title>${escapeXml(`${host}: ${row.count} views, ${row.uniques} unique`)}</title>`;
    body += `</g>`;
  });
  body += footer(o, { width: W, height: H, left: rollingFooter(o, isDemo), pad });
  return frame(o, {
    width: W,
    height: H,
    label: `${t(o.locale, "trafficSources")} for ${scope}`,
    body,
  });
}

export function renderPopularContentCard(
  entries: PathEntry[],
  o: RenderOptions,
  scope: string,
  isDemo = false,
): string {
  const theme = o.theme;
  const pad = 24;
  const W = widthOf(o, 580);
  if (entries.length === 0) {
    return emptyState(o, {
      width: W,
      height: 210,
      title: o.title ?? t(o.locale, "popularContent"),
      message: t(o.locale, "noPaths"),
      icon: "file",
    });
  }
  const rows = entries.slice(0, o.limit);
  const rowH = 36;
  const rowsTop = 76;
  const naturalH = rowsTop + rows.length * rowH + 30;
  const H = finalHeight(o, naturalH);
  const valueW = 84;
  const iconX = pad;

  let body = header(o, {
    title: o.title ?? t(o.locale, "popularContent"),
    subtitle: `${scope} · ${t(o.locale, "rolling14")}`,
    width: W,
    pad,
    rightLabel: isDemo ? t(o.locale, "demoData") : t(o.locale, "connected"),
    rightFill: isDemo ? withAlpha(theme.accent3, 0.12) : undefined,
    rightText: isDemo ? theme.accent3 : undefined,
  });
  body += `<g class="rp-fade rp-d1">`;
  body += text(pad + 24, 74, t(o.locale, "path"), { size: 8.5, fill: faintOf(theme), weight: 600 });
  body += text(W - pad, 74, `${t(o.locale, "count")} / ${t(o.locale, "unique")}`, {
    size: 8.5,
    fill: faintOf(theme),
    weight: 600,
    anchor: "end",
  });
  body += `</g>`;
  const colors = ROW_COLORS(o);
  rows.forEach((row, index) => {
    const y = rowsTop + index * rowH;
    const color = colors[index % colors.length]!;
    const main = (row.title && row.title.trim()) || row.path;
    const showPath = main !== row.path && row.path !== "/";
    const textX = iconX + 24;
    const maxW = W - pad - textX - valueW - 10;
    body += `<g class="rp-fade ${index === 1 ? "rp-d1" : index >= 2 ? "rp-d2" : ""}">`;
    body += `<rect x="${iconX}" y="${y + 2}" width="18" height="18" rx="5" fill="${withAlpha(color, 0.14)}"/>`;
    body += iconSvg("file", iconX + 4, y + 6, 10, color, 2.2);
    body += text(textX, y + 11, fitText(main, maxW, 10.5), {
      size: 10.5,
      weight: 600,
      fill: theme.text,
    });
    body += text(textX, y + 25, fitText(showPath ? row.path : row.path, maxW, 8.8, true), {
      size: 8.8,
      fill: faintOf(theme),
      mono: true,
    });
    body += text(W - pad, y + 11, `${fmt(o, row.count)} / ${fmt(o, row.uniques)}`, {
      size: 9.5,
      fill: mutedOf(theme),
      anchor: "end",
      mono: true,
    });
    body += `<title>${escapeXml(`${row.path}: ${row.count} views, ${row.uniques} unique`)}</title>`;
    body += `</g>`;
  });

  body += footer(o, { width: W, height: H, left: rollingFooter(o, isDemo), pad });
  return frame(o, {
    width: W,
    height: H,
    label: `${t(o.locale, "popularContent")} for ${scope}`,
    body,
  });
}

export interface CompareRow {
  name: string;
  fullName?: string;
  value: number;
}

export interface CompareInput {
  rows: CompareRow[];
  metric: MetricValue;
  owner: string;
  connectedData: boolean;
  isDemo?: boolean;
}

export function renderCompareCard(input: CompareInput, o: RenderOptions): string {
  const theme = o.theme;
  const pad = 24;
  const W = widthOf(o, 600);
  const { rows, metric, connectedData, isDemo = false } = input;
  if (rows.length === 0) {
    return emptyState(o, {
      width: W,
      height: 210,
      title: o.title ?? t(o.locale, "compare"),
      message: t(o.locale, "noPublicDataBody"),
      icon: "repo",
    });
  }
  const rowH = 42;
  const rowsTop = 72;
  const naturalH = rowsTop + rows.length * rowH + 32;
  const H = finalHeight(o, naturalH);
  const max = Math.max(1, ...rows.map((row) => row.value));
  const colors = ROW_COLORS(o);

  let body = header(o, {
    title: o.title ?? t(o.locale, "compare"),
    subtitle: `@${input.owner} · ${metricLabel(o, metric)}`,
    width: W,
    pad,
    rightLabel: isDemo
      ? t(o.locale, "demoData")
      : connectedData
        ? t(o.locale, "connected")
        : t(o.locale, "publicStats"),
    rightFill: connectedData && !isDemo ? withAlpha(theme.positive, 0.12) : undefined,
    rightText: connectedData && !isDemo ? theme.positive : undefined,
  });
  rows.forEach((row, index) => {
    const y = rowsTop + index * rowH;
    const color = colors[index % colors.length]!;
    body += `<g class="rp-fade ${index === 1 ? "rp-d1" : index >= 2 ? "rp-d2" : ""}">`;
    body += text(pad, y + 12, fitText(row.name, W - pad * 2 - 80, 11.5), {
      size: 11.5,
      weight: 600,
      fill: theme.text,
    });
    body += text(W - pad, y + 12, fmt(o, row.value), {
      size: 11,
      weight: 700,
      fill: theme.text,
      anchor: "end",
      mono: true,
    });
    body += progressBar(
      pad,
      y + 19,
      W - pad * 2,
      8,
      (row.value / max) * 100,
      color,
      trackOf(theme),
    );
    body += `<title>${escapeXml(`${row.fullName ?? row.name}: ${row.value} ${metricLabel(o, metric)}`)}</title>`;
    body += `</g>`;
  });
  const left = connectedData
    ? `${metricLabel(o, metric)} · ${isDemo ? `${t(o.locale, "demoData")} · ` : ""}${t(o.locale, "connectedData")}`
    : `${metricLabel(o, metric)} · ${t(o.locale, "publicData")}`;
  body += footer(o, { width: W, height: H, left, pad });
  return frame(o, {
    width: W,
    height: H,
    label: `${t(o.locale, "compare")} for ${input.owner}`,
    body,
  });
}

/** Format a lifetime note for reuse by route-level notices if needed. */
export function lifetimeFooterFor(o: RenderOptions, since: string | null, isDemo: boolean): string {
  const sinceText = since
    ? t(o.locale, "lifetimeSince", { date: formatLongDate(since, o.locale) })
    : t(o.locale, "connectedData");
  return `${isDemo ? `${t(o.locale, "demoData")} · ` : ""}${sinceText}`;
}
