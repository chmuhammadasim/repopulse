import {
  addDays,
  formatLongDate,
  formatNumber,
  formatPercent,
  formatShortDate,
  isoDate,
  localeTag,
} from "@/lib/format";
import { t } from "@/lib/i18n";
import {
  aggregateSeries,
  averagePerDay,
  bucketSeries,
  computeGrowth,
  filterPeriod,
  latestDate,
  peakDay,
  streakDays,
  sumPoints,
  type BucketPoint,
} from "@/lib/analytics/aggregate";
import type {
  DailyPoint,
  PublicRepoSummary,
  PublicSnapshotPayload,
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
  n,
  panelBorderOf,
  panelOf,
  text,
  tileGrid,
  trackOf,
  widthOf,
  withAlpha,
  type IconName,
  type RenderOptions,
  type Tile,
} from "@/lib/svg/core";

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export function combinedSeries(analytics: RepoAnalytics[]): DailyPoint[] {
  return aggregateSeries(analytics.map((item) => item.snapshot.daily));
}

function analyticsSince(analytics: RepoAnalytics[]): string | null {
  let since: string | null = null;
  for (const item of analytics) {
    const value = item.snapshot.lifetime.since;
    if (value && (!since || value < since)) since = value;
  }
  return since;
}

function allDemo(analytics: RepoAnalytics[]): boolean {
  return analytics.length > 0 && analytics.every((item) => item.snapshot.isDemo);
}

function lifetimeNote(o: RenderOptions, analytics: RepoAnalytics[]): string {
  const since = analyticsSince(analytics);
  const demo = allDemo(analytics) ? `${t(o.locale, "demoData")} · ` : "";
  const sinceText = since
    ? t(o.locale, "lifetimeSince", { date: formatLongDate(since, o.locale) })
    : t(o.locale, "connectedData");
  return `${demo}${sinceText}`;
}

function scopeLabel(analytics: RepoAnalytics[], owner: string | undefined, locale: string): string {
  if (analytics.length === 1) return analytics[0]!.fullName;
  const name = owner ?? analytics[0]?.owner ?? "";
  return `${name} · ${analytics.length} ${t(locale, "repositories")}`;
}

function noGraphData(o: RenderOptions, W: number, message: string): string {
  return emptyState(o, {
    width: W,
    height: 220,
    title: t(o.locale, "noDataTitle"),
    message,
    icon: "pulse",
  });
}

// ---------------------------------------------------------------------------
// Overall traffic card (/api/traffic)
// ---------------------------------------------------------------------------

export function renderTrafficOverviewCard(
  analytics: RepoAnalytics[],
  o: RenderOptions,
  owner?: string,
): string {
  const theme = o.theme;
  const pad = 24;
  const W = widthOf(o, 560);
  const series = combinedSeries(analytics);
  let views = 0;
  let visitors = 0;
  let clones = 0;
  let uniqueClones = 0;
  for (const item of analytics) {
    views += item.snapshot.lifetime.views;
    visitors += item.snapshot.lifetime.uniqueViewsDailySum;
    clones += item.snapshot.lifetime.clones;
    uniqueClones += item.snapshot.lifetime.uniqueClonesDailySum;
  }
  const show = o.show;
  const hide = o.hide ?? [];
  const wants = (metric: "views" | "visitors" | "clones") => {
    if (hide.includes(metric)) return false;
    if (show && show.length > 0) return show.includes(metric);
    return true;
  };
  const tiles: Tile[] = [];
  if (wants("views")) {
    tiles.push({
      label: t(o.locale, "views"),
      value: fmt(o, views),
      sub: t(o.locale, "allTime"),
      icon: "eye",
      accent: theme.title,
    });
  }
  if (wants("visitors")) {
    tiles.push({
      label: t(o.locale, "dailyUniques"),
      value: fmt(o, visitors),
      sub: t(o.locale, "perDay"),
      icon: "users",
      accent: theme.accent3,
    });
  }
  if (wants("clones")) {
    tiles.push({
      label: t(o.locale, "clones"),
      value: fmt(o, clones),
      sub: `${fmt(o, uniqueClones)} ${t(o.locale, "dailyCloneUniques").toLowerCase()}`,
      icon: "clone",
      accent: theme.accent2,
    });
  }
  if (tiles.length === 0) {
    tiles.push(
      {
        label: t(o.locale, "views"),
        value: fmt(o, views),
        icon: "eye",
        accent: theme.title,
      },
      {
        label: t(o.locale, "clones"),
        value: fmt(o, clones),
        icon: "clone",
        accent: theme.accent2,
      },
    );
  }
  const cols =
    tiles.length >= 3 && W >= 480 ? Math.min(3, tiles.length) : tiles.length === 1 ? 1 : 2;
  const grid = tileGrid(o, tiles, { x: pad, y: 66, width: W - pad * 2, cols, tileH: 74, gap: 10 });
  const stripY = 66 + grid.height + 10;
  const windowStats = sumPoints(series);
  const avg = averagePerDay(series);
  const daysCollected = windowStats.days;
  const since = analyticsSince(analytics);
  const naturalH = stripY + 34 + 34;
  const H = finalHeight(o, naturalH);
  let body = header(o, {
    title: o.title ?? t(o.locale, "repoTraffic"),
    subtitle: `${scopeLabel(analytics, owner, o.locale)}${since ? ` · ${t(o.locale, "sinceDate", { date: formatLongDate(since, o.locale) })}` : ""}`,
    width: W,
    pad,
    rightLabel: allDemo(analytics) ? t(o.locale, "demoData") : t(o.locale, "connected"),
    rightFill: allDemo(analytics) ? withAlpha(theme.accent3, 0.12) : undefined,
    rightText: allDemo(analytics) ? theme.accent3 : undefined,
  });
  body += grid.svg;
  body += `<g class="rp-fade rp-d2"><rect x="${pad}" y="${n(stripY)}" width="${n(W - pad * 2)}" height="34" rx="9" fill="${panelOf(theme)}" stroke="${panelBorderOf(theme)}" stroke-width="1"/>`;
  body += text(
    pad + 12,
    stripY + 21,
    fitText(`${t(o.locale, "collectedDays", { n: daysCollected })}`, (W - pad * 2) * 0.5, 10),
    {
      size: 10,
      fill: mutedOf(theme),
    },
  );
  body += text(
    W - pad - 12,
    stripY + 21,
    fitText(`${t(o.locale, "avgPerDay")}: ${fmt(o, Math.round(avg))}`, (W - pad * 2) * 0.45, 10),
    {
      size: 10,
      fill: mutedOf(theme),
      anchor: "end",
    },
  );
  body += `</g>`;
  const overviewFooter = `${allDemo(analytics) ? `${t(o.locale, "demoData")} · ` : ""}${t(o.locale, "dailyUniquesNote")}`;
  body += footer(o, { width: W, height: H, left: overviewFooter, pad });
  return frame(o, {
    width: W,
    height: H,
    label: `${t(o.locale, "repoTraffic")} for ${scopeLabel(analytics, owner, o.locale)}`,
    body,
  });
}

// ---------------------------------------------------------------------------
// Repository card (/api/repo): connected traffic or public repo stats
// ---------------------------------------------------------------------------

export interface RepoCardInput {
  publicRepo?: PublicRepoSummary;
  analytics?: RepoAnalytics[];
  ownerLogin: string;
}

export function renderRepoTrafficCard(input: RepoCardInput, o: RenderOptions): string {
  const theme = o.theme;
  const pad = 24;
  const W = widthOf(o, 560);
  const analytics = input.analytics ?? [];
  const useConnected = analytics.length > 0;
  const snapshot: PublicSnapshotPayload | undefined = analytics[0]?.snapshot;
  const pub = input.publicRepo;
  const repoName = snapshot?.repo ?? pub?.name ?? analytics[0]?.name ?? "repository";
  const fullName = snapshot?.fullName ?? pub?.fullName ?? analytics[0]?.fullName ?? repoName;
  const hide = o.hide ?? [];
  const show = o.show;
  let tiles: Tile[] = [];

  if (useConnected && snapshot) {
    const wants = (metric: string) => {
      if (hide.includes(metric)) return false;
      if (show && show.length > 0) return show.includes(metric);
      return ["views", "visitors", "clones", "stars"].includes(metric);
    };
    if (wants("views"))
      tiles.push({
        label: t(o.locale, "views"),
        value: fmt(o, snapshot.lifetime.views),
        sub: t(o.locale, "allTime"),
        icon: "eye",
        accent: theme.title,
      });
    if (wants("visitors"))
      tiles.push({
        label: t(o.locale, "dailyUniques"),
        value: fmt(o, snapshot.lifetime.uniqueViewsDailySum),
        sub: t(o.locale, "perDay"),
        icon: "users",
        accent: theme.accent3,
      });
    if (wants("clones"))
      tiles.push({
        label: t(o.locale, "clones"),
        value: fmt(o, snapshot.lifetime.clones),
        sub: t(o.locale, "allTime"),
        icon: "clone",
        accent: theme.accent2,
      });
    if (wants("stars"))
      tiles.push({
        label: t(o.locale, "stars"),
        value: fmt(o, snapshot.stars),
        icon: "star",
        accent: theme.accent3,
      });
    if (wants("forks"))
      tiles.push({
        label: t(o.locale, "forks"),
        value: fmt(o, snapshot.forks),
        icon: "fork",
        accent: theme.accent,
      });
    if (wants("repos"))
      tiles.push({
        label: t(o.locale, "watchers"),
        value: fmt(o, snapshot.watchers),
        icon: "user",
        accent: theme.title,
      });
    if (tiles.length === 0) {
      tiles = [
        {
          label: t(o.locale, "views"),
          value: fmt(o, snapshot.lifetime.views),
          icon: "eye",
          accent: theme.title,
        },
        {
          label: t(o.locale, "clones"),
          value: fmt(o, snapshot.lifetime.clones),
          icon: "clone",
          accent: theme.accent2,
        },
      ];
    }
  } else if (pub) {
    const wants = (metric: string) => {
      if (hide.includes(metric)) return false;
      if (show && show.length > 0) return show.includes(metric);
      return ["stars", "forks", "watchers", "issues"].includes(metric);
    };
    if (wants("stars"))
      tiles.push({
        label: t(o.locale, "stars"),
        value: fmt(o, pub.stars),
        icon: "star",
        accent: theme.accent3,
      });
    if (wants("forks"))
      tiles.push({
        label: t(o.locale, "forks"),
        value: fmt(o, pub.forks),
        icon: "fork",
        accent: theme.accent,
      });
    if (pub.isPrivate === false && wants("watchers"))
      tiles.push({
        label: t(o.locale, "watchers"),
        value: fmt(o, pub.watchers),
        icon: "eye",
        accent: theme.title,
      });
    if (wants("issues"))
      tiles.push({
        label: t(o.locale, "openIssues"),
        value: fmt(o, pub.openIssues),
        icon: "alert",
        accent: theme.accent2,
      });
    if (tiles.length === 0) {
      tiles = [
        {
          label: t(o.locale, "stars"),
          value: fmt(o, pub.stars),
          icon: "star",
          accent: theme.accent3,
        },
        {
          label: t(o.locale, "forks"),
          value: fmt(o, pub.forks),
          icon: "fork",
          accent: theme.accent,
        },
      ];
    }
  }
  const cols = tiles.length === 1 ? 1 : 2;
  const grid = tileGrid(o, tiles, { x: pad, y: 66, width: W - pad * 2, cols, tileH: 72, gap: 10 });
  const metaY = 66 + grid.height + 22;
  let meta = "";
  if (useConnected && snapshot) {
    const metaParts = [
      snapshot.language ?? null,
      `${fmt(o, snapshot.forks)} ${t(o.locale, "forks").toLowerCase()}`,
      `${fmt(o, snapshot.openIssues)} ${t(o.locale, "openIssues").toLowerCase()}`,
      snapshot.lifetime.lastDate
        ? `${t(o.locale, "updated", { date: formatLongDate(snapshot.lifetime.lastDate, o.locale) })}`
        : null,
    ].filter(Boolean);
    meta = metaParts.join(" · ");
  } else if (pub) {
    const metaParts = [
      pub.language,
      pub.createdAt
        ? t(o.locale, "sinceDate", { date: formatLongDate(pub.createdAt, o.locale) })
        : null,
      pub.pushedAt
        ? `${t(o.locale, "updated", { date: formatLongDate(pub.pushedAt, o.locale) })}`
        : null,
    ].filter(Boolean);
    meta = metaParts.join(" · ");
  }
  const naturalH = metaY + 32;
  const H = finalHeight(o, naturalH);
  let body = header(o, {
    title: o.title ?? repoName,
    subtitle: fullName,
    width: W,
    pad,
    rightLabel: useConnected
      ? snapshot?.isDemo
        ? t(o.locale, "demoData")
        : t(o.locale, "connected")
      : t(o.locale, "publicStats"),
    rightFill: useConnected && !snapshot?.isDemo ? withAlpha(theme.positive, 0.12) : undefined,
    rightText: useConnected && !snapshot?.isDemo ? theme.positive : undefined,
  });
  body += grid.svg;
  body += `<g class="rp-fade rp-d2">${text(pad, metaY, fitText(meta, W - pad * 2, 10), { size: 10, fill: mutedOf(theme) })}</g>`;
  const footerLeft = useConnected
    ? lifetimeNote(o, analytics)
    : `${t(o.locale, "publicData")} · ${t(o.locale, "noTrafficHint")}`;
  body += footer(o, { width: W, height: H, left: footerLeft, pad });
  return frame(o, { width: W, height: H, label: `${repoName} repository analytics`, body });
}

// ---------------------------------------------------------------------------
// Graph card (/api/graph) — line and bar
// ---------------------------------------------------------------------------

/**
 * Choose a "nice" axis maximum that splits into four clean steps so Y-axis
 * labels are readable (0/100/200/300/400 rather than 0/167/333/500).
 */
function niceAxisMax(value: number, ticks = 4): number {
  if (!Number.isFinite(value) || value <= 0) return ticks;
  const rawStep = value / ticks;
  const exponent = Math.floor(Math.log10(rawStep));
  const fraction = rawStep / 10 ** exponent;
  const niceFraction =
    fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
  return niceFraction * 10 ** exponent * ticks;
}

function axisLabel(value: number, o: RenderOptions): string {
  if (value >= 1000) return fmt(o, value);
  if (Number.isInteger(value)) return formatNumber(value, o.locale, false);
  return new Intl.NumberFormat(localeTag(o.locale), {
    maximumFractionDigits: 1,
    minimumFractionDigits: 0,
  }).format(value);
}

function roundRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const radius = Math.max(0, Math.min(r, w / 2, h));
  if (h <= 0) return "";
  return `M${n(x)},${n(y + h)} V${n(y + radius)} Q${n(x)},${n(y)} ${n(x + radius)},${n(y)} H${n(x + w - radius)} Q${n(x + w)},${n(y)} ${n(x + w)},${n(y + radius)} V${n(y + h)} Z`;
}

export function renderGraphCard(
  analytics: RepoAnalytics[],
  o: RenderOptions,
  owner?: string,
): string {
  const theme = o.theme;
  const pad = 24;
  const W = widthOf(o, 660);
  const series = filterPeriod(combinedSeries(analytics), o.period);
  if (series.length === 0) {
    return noGraphData(o, W, `No daily traffic was recorded in the last ${o.period} days.`);
  }
  const isBar = o.chart === "bar";
  const plotX = pad + 42;
  const plotY = 96;
  const plotW = Math.max(120, W - pad - plotX);
  const plotH = 154;
  const naturalH = plotY + plotH + 52;
  const H = finalHeight(o, naturalH);
  const isAllDemo = allDemo(analytics);
  const title =
    o.title ??
    (isBar
      ? `${t(o.locale, "viewsAndClones")} · ${t(o.locale, "daily").replace(/^./, (c) => c.toUpperCase())}`
      : `${t(o.locale, "viewsAndClones")}`);
  let body = header(o, {
    title,
    subtitle: `${scopeLabel(analytics, owner, o.locale)} · ${t(o.locale, "lastDays", { n: o.period })}`,
    width: W,
    pad,
    rightLabel: isAllDemo ? t(o.locale, "demoData") : t(o.locale, "connected"),
    rightFill: isAllDemo ? withAlpha(theme.accent3, 0.12) : undefined,
    rightText: isAllDemo ? theme.accent3 : undefined,
  });

  const defs = `<linearGradient id="rpAreaViews" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${escapeXml(theme.title)}" stop-opacity="0.3"/><stop offset="100%" stop-color="${escapeXml(theme.title)}" stop-opacity="0"/></linearGradient>`;

  // Legend
  body += `<g class="rp-fade rp-d1">`;
  body += `<circle cx="${pad + 4}" cy="${plotY - 14}" r="3.5" fill="${theme.title}"/>${text(pad + 13, plotY - 10.5, t(o.locale, "views"), { size: 9.5, fill: mutedOf(theme), weight: 600 })}`;
  body += `<circle cx="${pad + 72}" cy="${plotY - 14}" r="3.5" fill="${theme.accent2}"/>${text(pad + 81, plotY - 10.5, t(o.locale, "clones"), { size: 9.5, fill: mutedOf(theme), weight: 600 })}`;
  body += `</g>`;

  let buckets: BucketPoint[] = [];
  let maxValue: number;
  if (isBar) {
    buckets = bucketSeries(series, W >= 560 ? 26 : 16);
    maxValue = Math.max(0, ...buckets.map((bucket) => Math.max(bucket.views, bucket.clones)));
  } else {
    maxValue = Math.max(0, ...series.map((point) => Math.max(point.views, point.clones)));
  }
  const ticks = 4;
  const yMax = niceAxisMax(maxValue, ticks);
  // Grid and Y labels
  body += `<g class="rp-fade rp-d1">`;
  for (let index = 0; index <= ticks; index += 1) {
    const value = (yMax * index) / ticks;
    const y = plotY + plotH - (plotH * index) / ticks;
    body += `<line x1="${plotX}" y1="${n(y)}" x2="${plotX + plotW}" y2="${n(y)}" stroke="${trackOf(theme)}" stroke-width="1" stroke-dasharray="${index === 0 ? "0" : "3 4"}"/>`;
    body += text(plotX - 8, y + 3.5, axisLabel(value, o), {
      size: 8.5,
      fill: faintOf(theme),
      anchor: "end",
      mono: true,
    });
  }
  body += `</g>`;

  const yFor = (value: number) => plotY + plotH - (Math.max(0, value) / yMax) * plotH;

  if (isBar) {
    const count = buckets.length;
    const slotW = plotW / count;
    const gap = Math.min(3, slotW * 0.18);
    const groupW = Math.max(2, slotW - gap);
    const barW = Math.max(1.5, Math.min(8, (groupW - 2) / 2));
    body += `<g class="rp-fade rp-d2">`;
    buckets.forEach((bucket, index) => {
      const cx = plotX + index * slotW + slotW / 2;
      const viewsY = yFor(bucket.views);
      const clonesY = yFor(bucket.clones);
      const viewsH = Math.max(0, plotY + plotH - viewsY);
      const clonesH = Math.max(0, plotY + plotH - clonesY);
      const vx = cx - barW - 1;
      const cxp = cx + 1;
      body += `<g><title>${escapeXml(`${formatShortDate(bucket.startDate, o.locale)}–${formatShortDate(bucket.endDate, o.locale)}: ${bucket.views} views, ${bucket.clones} clones`)}</title>`;
      body += `<path d="${roundRectPath(vx, viewsY, barW, viewsH, 1.5)}" fill="${theme.title}"/>`;
      body += `<path d="${roundRectPath(cxp, clonesY, barW, clonesH, 1.5)}" fill="${theme.accent2}"/>`;
      body += `</g>`;
    });
    body += `</g>`;
  } else {
    const points = series;
    const stepX = points.length > 1 ? plotW / (points.length - 1) : 0;
    const xAt = (index: number) => (points.length > 1 ? plotX + index * stepX : plotX + plotW / 2);
    const viewsCoords = points.map((point, index) => [xAt(index), yFor(point.views)] as const);
    const clonesCoords = points.map((point, index) => [xAt(index), yFor(point.clones)] as const);
    const linePath = (coords: ReadonlyArray<readonly [number, number]>) =>
      coords.map(([x, y], index) => `${index === 0 ? "M" : "L"}${n(x)},${n(y)}`).join(" ");
    const areaPath = `${linePath(viewsCoords)} L${n(viewsCoords[viewsCoords.length - 1]![0])},${n(plotY + plotH)} L${n(viewsCoords[0]![0])},${n(plotY + plotH)} Z`;
    body += `<g class="rp-fade rp-d2"><path d="${areaPath}" fill="url(#rpAreaViews)"/><path d="${linePath(viewsCoords)}" fill="none" stroke="${theme.title}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><path d="${linePath(clonesCoords)}" fill="none" stroke="${theme.accent2}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="4 3"/>`;
    const last = points[points.length - 1]!;
    const lx = viewsCoords[viewsCoords.length - 1]![0];
    const ly = viewsCoords[viewsCoords.length - 1]![1];
    body += `<circle cx="${n(lx)}" cy="${n(ly)}" r="3.2" fill="${theme.title}" stroke="${theme.background}" stroke-width="1.5"/>`;
    const labelText = fmt(o, last.views);
    const labelW = labelText.length * 6 + 12;
    const labelX = Math.min(Math.max(lx - labelW / 2, plotX), plotX + plotW - labelW);
    body += `<rect x="${n(labelX)}" y="${n(Math.max(plotY - 4, ly - 24))}" width="${n(labelW)}" height="17" rx="5" fill="${panelOf(theme)}" stroke="${panelBorderOf(theme)}" stroke-width="1"/>`;
    body += text(labelX + labelW / 2, Math.max(plotY - 4, ly - 24) + 12, labelText, {
      size: 9,
      weight: 700,
      fill: theme.text,
      anchor: "middle",
      mono: true,
    });
    body += `</g>`;
  }

  // X labels
  body += `<g class="rp-fade rp-d2">`;
  if (isBar) {
    const count = buckets.length;
    const slotW = plotW / count;
    const indices =
      count <= 3 ? buckets.map((_, index) => index) : [0, Math.floor((count - 1) / 2), count - 1];
    indices.forEach((index, order) => {
      const bucket = buckets[index]!;
      const cx = plotX + index * slotW + slotW / 2;
      const anchor =
        order === 0 && count > 1
          ? "start"
          : order === indices.length - 1 && count > 1
            ? "end"
            : "middle";
      const x =
        anchor === "start"
          ? Math.max(plotX, cx - slotW / 2)
          : anchor === "end"
            ? Math.min(plotX + plotW, cx + slotW / 2)
            : cx;
      body += text(x, plotY + plotH + 18, formatShortDate(bucket.startDate, o.locale), {
        size: 9,
        fill: faintOf(theme),
        anchor,
        mono: true,
      });
    });
  } else {
    const points = series;
    const count = points.length;
    const stepX = count > 1 ? plotW / (count - 1) : 0;
    const indices =
      count === 1 ? [0] : count === 2 ? [0, 1] : [0, Math.floor((count - 1) / 2), count - 1];
    indices.forEach((index, order) => {
      const point = points[index]!;
      const x = count > 1 ? plotX + index * stepX : plotX + plotW / 2;
      const anchor =
        count > 1 && order === 0
          ? "start"
          : count > 1 && order === indices.length - 1
            ? "end"
            : "middle";
      body += text(x, plotY + plotH + 18, formatShortDate(point.date, o.locale), {
        size: 9,
        fill: faintOf(theme),
        anchor,
        mono: true,
      });
    });
  }
  body += `</g>`;

  const footerLeft = `${t(o.locale, "lastDays", { n: o.period })} · ${isAllDemo ? `${t(o.locale, "demoData")} · ` : ""}${t(o.locale, "connectedData")}`;
  body += footer(o, { width: W, height: H, left: footerLeft, pad });
  return frame(o, {
    width: W,
    height: H,
    label: `${t(o.locale, "repoTraffic")} graph for ${scopeLabel(analytics, owner, o.locale)}`,
    body,
    defs,
  });
}

// ---------------------------------------------------------------------------
// Growth card (/api/growth)
// ---------------------------------------------------------------------------

function directionColor(o: RenderOptions, direction: "up" | "down" | "flat" | "new"): string {
  if (direction === "up") return o.theme.positive;
  if (direction === "down") return o.theme.negative;
  return o.theme.title;
}

export function renderGrowthCard(
  analytics: RepoAnalytics[],
  o: RenderOptions,
  owner?: string,
): string {
  const theme = o.theme;
  const pad = 24;
  const W = widthOf(o, 500);
  const series = combinedSeries(analytics);
  if (series.length === 0) return noGraphData(o, W, "No daily traffic has been collected yet.");
  const viewsGrowth = computeGrowth(series, o.period, "views");
  const clonesGrowth = computeGrowth(series, o.period, "clones");
  const naturalH = 252;
  const H = finalHeight(o, naturalH);
  const isAllDemo = allDemo(analytics);
  const color = directionColor(o, viewsGrowth.direction);
  const bigLabel =
    viewsGrowth.direction === "new"
      ? t(o.locale, "newLabel")
      : viewsGrowth.changePercent === null
        ? "—"
        : formatPercent(viewsGrowth.changePercent, o.locale);
  const subLabel =
    viewsGrowth.direction === "new"
      ? `${fmt(o, viewsGrowth.current)} · ${t(o.locale, "noPrevious")}`
      : `${fmt(o, viewsGrowth.current)} ${t(o.locale, "current").toLowerCase()} · ${fmt(o, viewsGrowth.previous)} ${t(o.locale, "previous").toLowerCase()}`;

  let body = header(o, {
    title: o.title ?? t(o.locale, "growth"),
    subtitle: `${scopeLabel(analytics, owner, o.locale)} · ${t(o.locale, "lastDays", { n: o.period })} ${t(o.locale, "vsPrevious")}`,
    width: W,
    pad,
    rightLabel: isAllDemo ? t(o.locale, "demoData") : t(o.locale, "connected"),
    rightFill: isAllDemo ? withAlpha(theme.accent3, 0.12) : undefined,
    rightText: isAllDemo ? theme.accent3 : undefined,
  });

  // Left: headline change
  body += `<g class="rp-fade rp-d1">`;
  body += text(pad, 86, `${t(o.locale, "views")} · ${t(o.locale, "change")}`, {
    size: 10,
    fill: mutedOf(theme),
    weight: 600,
  });
  const arrowIcon: IconName = viewsGrowth.direction === "down" ? "arrowDown" : "arrowUp";
  body += `<circle cx="${pad + 12}" cy="128" r="12" fill="${withAlpha(color, 0.14)}"/>`;
  body += iconSvg(arrowIcon, pad + 5, 121, 14, color, 2.3);
  body += text(pad + 32, 141, fitText(bigLabel, W * 0.48 - 40, 34), {
    size: 34,
    weight: 700,
    fill: color,
  });
  body += text(pad, 162, fitText(subLabel, W * 0.5 - 8, 10), { size: 10, fill: mutedOf(theme) });
  body += `</g>`;

  // Right: sparkline
  const sparkPoints = filterPeriod(series, o.period);
  const sx = Math.round(W * 0.56);
  const sy = 84;
  const sw = W - pad - sx;
  const sh = 62;
  if (sparkPoints.length > 0 && sw > 40) {
    const max = Math.max(1, ...sparkPoints.map((point) => point.views));
    const step = sparkPoints.length > 1 ? sw / (sparkPoints.length - 1) : 0;
    const coords = sparkPoints.map(
      (point, index) =>
        [
          sparkPoints.length > 1 ? sx + index * step : sx + sw / 2,
          sy + sh - (point.views / max) * sh,
        ] as const,
    );
    const line = coords
      .map(([x, y], index) => `${index === 0 ? "M" : "L"}${n(x)},${n(y)}`)
      .join(" ");
    const area = `${line} L${n(coords[coords.length - 1]![0])},${n(sy + sh)} L${n(coords[0]![0])},${n(sy + sh)} Z`;
    body += `<g class="rp-fade rp-d2"><rect x="${sx - 8}" y="${sy - 8}" width="${sw + 16}" height="${sh + 22}" rx="10" fill="${panelOf(theme)}" stroke="${panelBorderOf(theme)}" stroke-width="1"/>`;
    body += `<path d="${area}" fill="${withAlpha(theme.title, 0.14)}"/><path d="${line}" fill="none" stroke="${theme.title}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    const lastCoord = coords[coords.length - 1]!;
    body += `<circle cx="${n(lastCoord[0])}" cy="${n(lastCoord[1])}" r="2.8" fill="${theme.title}"/>`;
    body += text(sx, sy + sh + 10, t(o.locale, "lastDays", { n: o.period }), {
      size: 8.5,
      fill: faintOf(theme),
    });
    body += `</g>`;
  }

  // Divider + clones row
  const rowY = 196;
  body += `<g class="rp-fade rp-d2"><line x1="${pad}" y1="178" x2="${W - pad}" y2="178" stroke="${panelBorderOf(theme)}" stroke-width="1"/>`;
  body += text(pad, rowY, t(o.locale, "clones"), { size: 10.5, fill: mutedOf(theme), weight: 600 });
  const cloneColor = directionColor(o, clonesGrowth.direction);
  const cloneLabel =
    clonesGrowth.direction === "new"
      ? t(o.locale, "newLabel")
      : clonesGrowth.changePercent === null
        ? "—"
        : formatPercent(clonesGrowth.changePercent, o.locale);
  const cloneSub = `${fmt(o, clonesGrowth.current)} / ${fmt(o, clonesGrowth.previous)}`;
  body += text(W - pad, rowY, `${cloneLabel}  ·  ${cloneSub}`, {
    size: 10.5,
    fill: cloneColor,
    anchor: "end",
    mono: true,
    weight: 600,
  });
  // Two comparison bars: current vs previous (views)
  const barsMax = Math.max(1, viewsGrowth.current, viewsGrowth.previous);
  const barW = W - pad * 2;
  body += text(pad, rowY + 22, `${t(o.locale, "current")}`, { size: 8.5, fill: faintOf(theme) });
  body += text(pad, rowY + 38, `${t(o.locale, "previous")}`, { size: 8.5, fill: faintOf(theme) });
  const barX = pad + 56;
  const barAvail = barW - 56;
  body += `<rect x="${barX}" y="${rowY + 15}" width="${n(barAvail)}" height="6" rx="3" fill="${trackOf(theme)}"/>`;
  body += `<rect x="${barX}" y="${rowY + 15}" width="${n(Math.max(2, (viewsGrowth.current / barsMax) * barAvail))}" height="6" rx="3" fill="${theme.title}"/>`;
  body += `<rect x="${barX}" y="${rowY + 31}" width="${n(barAvail)}" height="6" rx="3" fill="${trackOf(theme)}"/>`;
  body += `<rect x="${barX}" y="${rowY + 31}" width="${n(viewsGrowth.previous > 0 ? Math.max(2, (viewsGrowth.previous / barsMax) * barAvail) : 0)}" height="6" rx="3" fill="${mutedOf(theme)}"/>`;
  body += `</g>`;

  const footerLeft = viewsGrowth.partial
    ? `${t(o.locale, "lastDays", { n: o.period })} · partial history (${t(o.locale, "collectedDays", { n: viewsGrowth.currentDays })})`
    : `${t(o.locale, "lastDays", { n: o.period })} ${t(o.locale, "vsPrevious")} · ${isAllDemo ? `${t(o.locale, "demoData")} · ` : ""}${t(o.locale, "connectedData")}`;
  body += footer(o, { width: W, height: H, left: footerLeft, pad });
  return frame(o, {
    width: W,
    height: H,
    label: `${t(o.locale, "growth")} for ${scopeLabel(analytics, owner, o.locale)}`,
    body,
  });
}

// ---------------------------------------------------------------------------
// Weekly recap (/api/weekly)
// ---------------------------------------------------------------------------

export function renderWeeklyCard(
  analytics: RepoAnalytics[],
  o: RenderOptions,
  owner?: string,
): string {
  const theme = o.theme;
  const pad = 24;
  const W = widthOf(o, 580);
  const series = combinedSeries(analytics);
  const anchor = latestDate(series) ?? isoDate(new Date());
  const current = filterPeriod(series, 7, anchor);
  if (series.length === 0 || current.length === 0)
    return noGraphData(o, W, "No daily traffic has been collected for the last 7 days.");
  const currentTotals = sumPoints(current);
  const viewsGrowth = computeGrowth(series, 7, "views", anchor);
  const clonesGrowth = computeGrowth(series, 7, "clones", anchor);
  const previousPoints = filterPeriod(
    series,
    7,
    isoDate(addDays(new Date(`${anchor}T00:00:00.000Z`), -7)),
  );
  const previousTotals = sumPoints(previousPoints);
  const uniqueGrowth =
    previousTotals.uniqueViews > 0
      ? ((currentTotals.uniqueViews - previousTotals.uniqueViews) / previousTotals.uniqueViews) *
        100
      : null;
  const cloneUniqueGrowth =
    previousTotals.uniqueClones > 0
      ? ((currentTotals.uniqueClones - previousTotals.uniqueClones) / previousTotals.uniqueClones) *
        100
      : null;
  const deltaText = (prefix: string, change: number | null, currentValue: number) =>
    change === null
      ? currentValue > 0
        ? t(o.locale, "newLabel")
        : prefix
      : `${formatPercent(change, o.locale)} ${prefix}`;
  const tiles: Tile[] = [
    {
      label: t(o.locale, "views"),
      value: fmt(o, currentTotals.views),
      sub: deltaText(t(o.locale, "vsPrevious"), viewsGrowth.changePercent, currentTotals.views),
      icon: "eye",
      accent: theme.title,
    },
    {
      label: t(o.locale, "dailyUniques"),
      value: fmt(o, currentTotals.uniqueViews),
      sub: deltaText(t(o.locale, "vsPrevious"), uniqueGrowth, currentTotals.uniqueViews),
      icon: "users",
      accent: theme.accent3,
    },
    {
      label: t(o.locale, "clones"),
      value: fmt(o, currentTotals.clones),
      sub: deltaText(t(o.locale, "vsPrevious"), clonesGrowth.changePercent, currentTotals.clones),
      icon: "clone",
      accent: theme.accent2,
    },
    {
      label: t(o.locale, "dailyCloneUniques"),
      value: fmt(o, currentTotals.uniqueClones),
      sub: deltaText(t(o.locale, "vsPrevious"), cloneUniqueGrowth, currentTotals.uniqueClones),
      icon: "code",
      accent: theme.accent,
    },
  ];
  const grid = tileGrid(o, tiles, {
    x: pad,
    y: 66,
    width: W - pad * 2,
    cols: 2,
    tileH: 72,
    gap: 10,
  });
  const chartY = 66 + grid.height + 10;
  const chartH = 47;
  const naturalH = chartY + chartH + 22 + 34;
  const H = finalHeight(o, naturalH);
  const isAllDemo = allDemo(analytics);
  const startDate = isoDate(addDays(new Date(`${anchor}T00:00:00.000Z`), -6));

  let body = header(o, {
    title: o.title ?? t(o.locale, "weeklyRecap"),
    subtitle: `${scopeLabel(analytics, owner, o.locale)} · ${t(o.locale, "last7Days")}`,
    width: W,
    pad,
    rightLabel: `${formatShortDate(startDate, o.locale)} – ${formatShortDate(anchor, o.locale)}`,
    rightFill: withAlpha(theme.title, 0.1),
  });
  body += grid.svg;

  // 7-day views strip
  const days: Array<{ date: string; views: number; clones: number }> = [];
  const byDate = new Map(current.map((point) => [point.date, point]));
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = isoDate(addDays(new Date(`${anchor}T00:00:00.000Z`), -offset));
    const point = byDate.get(date);
    days.push({ date, views: point?.views ?? 0, clones: point?.clones ?? 0 });
  }
  const maxViews = Math.max(1, ...days.map((day) => day.views));
  const slotW = (W - pad * 2) / 7;
  const barW = Math.min(26, slotW * 0.5);
  body += `<g class="rp-fade rp-d2"><rect x="${pad}" y="${n(chartY)}" width="${n(W - pad * 2)}" height="${chartH + 22}" rx="10" fill="${panelOf(theme)}" stroke="${panelBorderOf(theme)}" stroke-width="1"/>`;
  body += text(pad + 10, chartY + 15, t(o.locale, "daily"), {
    size: 9,
    fill: mutedOf(theme),
    weight: 600,
  });
  days.forEach((day, index) => {
    const cx = pad + index * slotW + slotW / 2;
    const h = day.views > 0 ? Math.max(3, (day.views / maxViews) * 26) : 1.5;
    const y = chartY + 44 - h;
    body += `<g><title>${escapeXml(`${day.date}: ${day.views} views, ${day.clones} clones`)}</title><rect x="${n(cx - barW / 2)}" y="${n(y)}" width="${n(barW)}" height="${n(h)}" rx="2.5" fill="${day.views > 0 ? theme.title : trackOf(theme)}" opacity="${day.views > 0 ? "0.9" : "1"}"/></g>`;
    body += text(cx, chartY + 60, formatShortDate(day.date, o.locale), {
      size: 8.5,
      fill: faintOf(theme),
      anchor: "middle",
      mono: true,
    });
  });
  body += `</g>`;

  const footerLeft = `${t(o.locale, "last7Days")} ${t(o.locale, "vsPrevious")} · ${isAllDemo ? `${t(o.locale, "demoData")} · ` : ""}${t(o.locale, "dailyUniquesNote")}`;
  body += footer(o, { width: W, height: H, left: footerLeft, pad });
  return frame(o, {
    width: W,
    height: H,
    label: `${t(o.locale, "weeklyRecap")} for ${scopeLabel(analytics, owner, o.locale)}`,
    body,
  });
}

// ---------------------------------------------------------------------------
// Heatmap card (/api/heatmap)
// ---------------------------------------------------------------------------

function weekdayShort(locale: string, dayIndex: number): string {
  try {
    const date = new Date(Date.UTC(2024, 0, 7 + dayIndex));
    return new Intl.DateTimeFormat(localeTag(locale), { weekday: "short", timeZone: "UTC" }).format(
      date,
    );
  } catch {
    return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dayIndex] ?? "";
  }
}

function monthShort(locale: string, date: Date): string {
  try {
    return new Intl.DateTimeFormat(localeTag(locale), { month: "short", timeZone: "UTC" }).format(
      date,
    );
  } catch {
    return date.toISOString().slice(5, 7);
  }
}

function heatColor(o: RenderOptions, level: number): string {
  if (level <= 0) return trackOf(o.theme);
  const alphas = [0, 0.24, 0.44, 0.68, 1];
  if (level >= 4) return o.theme.title;
  return withAlpha(o.theme.title, alphas[level] ?? 0.24);
}

function heatLevel(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;
  const ratio = value / max;
  if (ratio > 0.75) return 4;
  if (ratio > 0.5) return 3;
  if (ratio > 0.25) return 2;
  return 1;
}

function renderCalendarHeatmap(item: RepoAnalytics, o: RenderOptions): string {
  const theme = o.theme;
  const pad = 24;
  const W = widthOf(o, 660);
  const weeks = Math.min(52, Math.max(4, Math.round(o.period / 7)));
  const daily = item.snapshot.daily;
  const anchorStr = latestDate(daily) ?? isoDate(new Date());
  const anchor = new Date(`${anchorStr}T00:00:00.000Z`);
  const end = addDays(anchor, (6 - anchor.getUTCDay() + 7) % 7);
  const start = addDays(end, -(weeks * 7 - 1));
  const startIso = isoDate(start);
  const endIso = isoDate(end);
  const inWindow = daily.filter((point) => point.date >= startIso && point.date <= endIso);
  const byDate = new Map(inWindow.map((point) => [point.date, point]));
  const max = Math.max(1, ...inWindow.map((point) => point.views));
  const cell = 11;
  const gap = 3;
  const gridX = pad + 30;
  const gridY = 98;
  const naturalH = gridY + 7 * (cell + gap) + 70;
  const H = finalHeight(o, naturalH);
  const isDemo = Boolean(item.snapshot.isDemo);
  const totals = sumPoints(inWindow);
  const best = peakDay(inWindow);
  const streak = streakDays(daily);

  let body = header(o, {
    title: o.title ?? t(o.locale, "heatmapTitle"),
    subtitle: `${item.fullName} · ${t(o.locale, "lastDays", { n: weeks * 7 })}`,
    width: W,
    pad,
    rightLabel: isDemo ? t(o.locale, "demoData") : t(o.locale, "connected"),
    rightFill: isDemo ? withAlpha(theme.accent3, 0.12) : undefined,
    rightText: isDemo ? theme.accent3 : undefined,
  });
  // Legend
  body += `<g class="rp-fade rp-d1">`;
  const legendX = W - pad - 5 * (cell + 3) - 62;
  body += text(legendX - 6, gridY - 8, t(o.locale, "less"), {
    size: 8.5,
    fill: faintOf(theme),
    anchor: "end",
  });
  for (let level = 0; level <= 4; level += 1) {
    body += `<rect x="${n(legendX + level * (cell + 3))}" y="${gridY - 16}" width="${cell}" height="${cell}" rx="2.5" fill="${heatColor(o, level)}"/>`;
  }
  body += text(legendX + 5 * (cell + 3) + 2, gridY - 8, t(o.locale, "more"), {
    size: 8.5,
    fill: faintOf(theme),
  });
  body += `</g>`;

  // Weekday labels
  body += `<g class="rp-fade rp-d1">`;
  [1, 3, 5].forEach((row) => {
    body += text(gridX - 8, gridY + row * (cell + gap) + cell - 2, weekdayShort(o.locale, row), {
      size: 8,
      fill: faintOf(theme),
      anchor: "end",
    });
  });
  body += `</g>`;

  // Month labels and cells
  let lastMonth = -1;
  const cells: string[] = [];
  for (let col = 0; col < weeks; col += 1) {
    const colStart = addDays(start, col * 7);
    if (colStart.getUTCMonth() !== lastMonth) {
      lastMonth = colStart.getUTCMonth();
      body += text(gridX + col * (cell + gap), gridY - 8, monthShort(o.locale, colStart), {
        size: 8,
        fill: faintOf(theme),
      });
    }
    for (let row = 0; row < 7; row += 1) {
      const date = isoDate(addDays(colStart, row));
      if (date < startIso || date > endIso) continue;
      const point = byDate.get(date);
      const views = point?.views ?? 0;
      const level = heatLevel(views, max);
      const x = gridX + col * (cell + gap);
      const y = gridY + row * (cell + gap);
      cells.push(
        `<rect x="${n(x)}" y="${n(y)}" width="${cell}" height="${cell}" rx="2.5" fill="${heatColor(o, level)}"><title>${escapeXml(`${date}: ${views} views, ${point?.clones ?? 0} clones`)}</title></rect>`,
      );
    }
  }
  body += `<g class="rp-fade rp-d2">${cells.join("")}</g>`;

  const statsY = gridY + 7 * (cell + gap) + 20;
  body += `<g class="rp-fade rp-d2"><line x1="${pad}" y1="${statsY - 14}" x2="${W - pad}" y2="${statsY - 14}" stroke="${panelBorderOf(theme)}" stroke-width="1"/>`;
  const statItems: Array<[string, string]> = [
    [t(o.locale, "views"), fmt(o, totals.views)],
    [t(o.locale, "avgPerDay"), fmt(o, Math.round(averagePerDay(inWindow)))],
    [
      t(o.locale, "bestDay"),
      best ? `${fmt(o, best.views)} · ${formatShortDate(best.date, o.locale)}` : "—",
    ],
    [t(o.locale, "streak"), `${streak} ${t(o.locale, "days")}`],
  ];
  const colW = (W - pad * 2) / statItems.length;
  statItems.forEach(([label, value], index) => {
    const cx = pad + index * colW;
    body += text(cx, statsY + 4, fitText(label, colW - 8, 8.5), {
      size: 8.5,
      fill: faintOf(theme),
    });
    body += text(cx, statsY + 20, fitText(value, colW - 8, 11.5), {
      size: 11.5,
      weight: 700,
      fill: theme.text,
    });
  });
  body += `</g>`;
  body += footer(o, { width: W, height: H, left: lifetimeNote(o, [item]), pad });
  return frame(o, {
    width: W,
    height: H,
    label: `Repository traffic heatmap for ${item.fullName}`,
    body,
  });
}

function renderRepoGridHeatmap(
  analytics: RepoAnalytics[],
  o: RenderOptions,
  owner?: string,
): string {
  const theme = o.theme;
  const pad = 24;
  const W = widthOf(o, 660);
  const rows = [...analytics]
    .sort((a, b) => b.snapshot.lifetime.views - a.snapshot.lifetime.views)
    .slice(0, 8);
  const bucketsCount = 12;
  const rowBuckets = rows.map((item) =>
    bucketSeries(filterPeriod(item.snapshot.daily, o.period), bucketsCount),
  );
  const maxCell = Math.max(1, ...rowBuckets.flat().map((bucket) => bucket.views));
  const labelW = Math.min(150, Math.round((W - pad * 2) * 0.3));
  const totalW = 50;
  const gridX = pad + labelW + 8;
  const gap = 3;
  const gridW = W - pad - totalW - 6 - gridX;
  const cellW = Math.max(6, (gridW - gap * (bucketsCount - 1)) / bucketsCount);
  const cellH = 15;
  const rowH = 24;
  const gridY = 84;
  const naturalH = gridY + rows.length * rowH + 20;
  const H = finalHeight(o, naturalH);
  const isAllDemo = allDemo(analytics);
  let body = header(o, {
    title: o.title ?? t(o.locale, "heatmapTitle"),
    subtitle: `${owner ?? rows[0]?.owner ?? ""} · ${t(o.locale, "lastDays", { n: o.period })} · ${bucketsCount} ${t(o.locale, "daily")}`,
    width: W,
    pad,
    rightLabel: isAllDemo ? t(o.locale, "demoData") : t(o.locale, "connected"),
    rightFill: isAllDemo ? withAlpha(theme.accent3, 0.12) : undefined,
    rightText: isAllDemo ? theme.accent3 : undefined,
  });
  // Legend
  body += `<g class="rp-fade rp-d1">`;
  body += text(gridX, gridY - 10, "← older", { size: 8, fill: faintOf(theme) });
  body += text(W - pad, gridY - 10, `newer · ${t(o.locale, "views")}`, {
    size: 8,
    fill: faintOf(theme),
    anchor: "end",
  });
  body += `</g>`;

  body += `<g class="rp-fade rp-d2">`;
  rows.forEach((item, rowIndex) => {
    const y = gridY + rowIndex * rowH;
    const buckets = rowBuckets[rowIndex] ?? [];
    const offset = bucketsCount - buckets.length;
    const total = sumPoints(filterPeriod(item.snapshot.daily, o.period)).views;
    body += text(pad, y + cellH - 4, fitText(item.name, labelW, 10.5), {
      size: 10.5,
      weight: 600,
      fill: theme.text,
    });
    for (let col = 0; col < bucketsCount; col += 1) {
      const x = gridX + col * (cellW + gap);
      const bucket = buckets[col - offset];
      const views = bucket?.views ?? 0;
      const level = heatLevel(views, maxCell);
      const tip = bucket
        ? `${item.name} · ${formatShortDate(bucket.startDate, o.locale)}–${formatShortDate(bucket.endDate, o.locale)}: ${views} views`
        : `${item.name}: no data`;
      body += `<rect x="${n(x)}" y="${n(y)}" width="${n(cellW)}" height="${cellH}" rx="3.5" fill="${heatColor(o, level)}"><title>${escapeXml(tip)}</title></rect>`;
    }
    body += text(W - pad, y + cellH - 4, fmt(o, total), {
      size: 9.5,
      weight: 600,
      fill: mutedOf(theme),
      anchor: "end",
      mono: true,
    });
  });
  body += `</g>`;
  body += footer(o, {
    width: W,
    height: H,
    left: `${isAllDemo ? `${t(o.locale, "demoData")} · ` : ""}${t(o.locale, "lastDays", { n: o.period })} · ${t(o.locale, "connectedData")}`,
    pad,
  });
  return frame(o, {
    width: W,
    height: H,
    label: `Repository views heatmap for ${owner ?? rows[0]?.owner ?? "repositories"}`,
    body,
  });
}

export function renderHeatmapCard(
  analytics: RepoAnalytics[],
  o: RenderOptions,
  owner?: string,
): string {
  if (analytics.length === 0) {
    return emptyState(o, {
      width: widthOf(o, 480),
      height: 220,
      title: t(o.locale, "noDataTitle"),
      message: t(o.locale, "noDataBody"),
      icon: "lock",
    });
  }
  const mode = o.mode === "auto" ? (analytics.length === 1 ? "calendar" : "repos") : o.mode;
  if (mode === "calendar") return renderCalendarHeatmap(analytics[0]!, o);
  return renderRepoGridHeatmap(analytics, o, owner);
}
