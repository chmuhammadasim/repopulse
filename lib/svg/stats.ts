import { formatLongDate, formatMonthYear, initials, truncateText } from "@/lib/format";
import { t, type LabelKey } from "@/lib/i18n";
import { computeImpactScore } from "@/lib/analytics/aggregate";
import type { LanguageBreakdown, PublicProfile, RepoAnalytics } from "@/lib/analytics/types";
import {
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
  pill,
  progressBar,
  text,
  tileGrid,
  widthOf,
  withAlpha,
  type RenderOptions,
  type Tile,
} from "@/lib/svg/core";
import { mixHex } from "@/lib/themes";

type StatMetric = "views" | "visitors" | "clones" | "stars" | "forks" | "followers" | "repos";

interface StatTotals {
  views: number;
  visitors: number;
  clones: number;
  since: string | null;
  isDemo: boolean;
}

function connectedTotals(analytics: RepoAnalytics[]): StatTotals | null {
  if (analytics.length === 0) return null;
  let views = 0;
  let visitors = 0;
  let clones = 0;
  let since: string | null = null;
  for (const item of analytics) {
    views += item.snapshot.lifetime.views;
    visitors += item.snapshot.lifetime.uniqueViewsDailySum;
    clones += item.snapshot.lifetime.clones;
    const itemSince = item.snapshot.lifetime.since;
    if (itemSince && (!since || itemSince < since)) since = itemSince;
  }
  return {
    views,
    visitors,
    clones,
    since,
    isDemo: analytics.every((item) => item.snapshot.isDemo),
  };
}

function buildTiles(
  profile: PublicProfile,
  o: RenderOptions,
  totals: StatTotals | null,
  metrics: StatMetric[],
): Tile[] {
  const theme = o.theme;
  const specs: Record<StatMetric, () => Tile> = {
    views: () => ({
      label: t(o.locale, "views"),
      value: fmt(o, totals?.views ?? 0),
      sub: t(o.locale, "allTime"),
      icon: "eye",
      accent: theme.title,
    }),
    visitors: () => ({
      label: t(o.locale, "dailyUniques"),
      value: fmt(o, totals?.visitors ?? 0),
      sub: t(o.locale, "perDay"),
      icon: "users",
      accent: theme.accent3,
    }),
    clones: () => ({
      label: t(o.locale, "clones"),
      value: fmt(o, totals?.clones ?? 0),
      sub: t(o.locale, "allTime"),
      icon: "clone",
      accent: theme.accent2,
    }),
    stars: () => ({
      label: t(o.locale, "stars"),
      value: fmt(o, profile.stats.stars),
      icon: "star",
      accent: theme.accent3,
    }),
    forks: () => ({
      label: t(o.locale, "forks"),
      value: fmt(o, profile.stats.forks),
      icon: "fork",
      accent: theme.accent,
    }),
    followers: () => ({
      label: t(o.locale, "followers"),
      value: fmt(o, profile.user.followers),
      icon: "user",
      accent: theme.title,
    }),
    repos: () => ({
      label: t(o.locale, "publicRepos"),
      value: fmt(o, profile.user.publicRepos),
      icon: "repo",
      accent: theme.accent2,
    }),
  };
  return metrics.map((metric) => specs[metric]());
}

function selectMetrics(
  o: RenderOptions,
  totals: StatTotals | null,
  layout: RenderOptions["layout"],
): StatMetric[] {
  const connected: StatMetric[] = totals ? ["views", "visitors", "clones"] : [];
  const guest: StatMetric[] = ["stars", "forks", "followers", "repos"];
  let chosen: StatMetric[];
  if (o.show && o.show.length > 0) {
    const order: StatMetric[] = [
      "views",
      "visitors",
      "clones",
      "stars",
      "forks",
      "followers",
      "repos",
    ];
    chosen = order.filter((metric) => o.show!.includes(metric));
  } else if (layout === "compact") {
    chosen = totals ? ["views", "visitors", "clones"] : ["followers", "repos", "stars"];
  } else if (totals) {
    chosen = ["views", "visitors", "clones", "stars", "forks", "followers", "repos"];
  } else {
    chosen = ["followers", "repos", "stars", "forks"];
  }
  if (o.hide) chosen = chosen.filter((metric) => !o.hide!.includes(metric));
  chosen = chosen.filter((metric) => connected.includes(metric) || guest.includes(metric));
  if (layout === "compact") chosen = chosen.slice(0, 3);
  if (chosen.length === 0)
    chosen = totals ? ["views", "visitors", "clones"] : ["followers", "repos", "stars", "forks"];
  return chosen;
}

export function renderProfileCard(profile: PublicProfile, o: RenderOptions): string {
  const theme = o.theme;
  const W = widthOf(o, 480);
  const naturalH = 174;
  const H = finalHeight(o, naturalH);
  const pad = 24;
  const { user, stats } = profile;
  const displayName = user.name || user.login;
  let body = "";
  // Top strip: brand + label
  body += `<g class="rp-fade">${o.icons ? `<rect x="${pad}" y="16" width="22" height="22" rx="7" fill="url(#rpBrand)"/>${iconSvg("pulse", pad + 4.5, 20.5, 13, theme.background, 2.4)}` : ""}${text(pad + (o.icons ? 30 : 0), 31, t(o.locale, "minimalProfile"), { size: 11.5, weight: 600, fill: mutedOf(theme) })}`;
  const label = t(o.locale, "publicStats");
  const pillWidth = label.length * 9.5 * 0.6 + 16;
  body += pill(W - pad - pillWidth, 16, label, {
    fill: withAlpha(theme.title, 0.12),
    textColor: theme.title,
    stroke: withAlpha(theme.title, 0.25),
  }).svg;
  body += `</g>`;

  const avatarY = 58;
  body += `<g class="rp-fade rp-d1"><circle cx="${pad + 24}" cy="${avatarY + 24}" r="24" fill="url(#rpBrand)"/>${text(pad + 24, avatarY + 30, initials(displayName), { size: 16, weight: 700, fill: theme.background, anchor: "middle" })}`;
  const infoX = pad + 60;
  const infoW = W - infoX - pad;
  body += text(infoX, avatarY + 12, fitText(displayName, infoW, 16), {
    size: 16,
    weight: 700,
    fill: theme.text,
  });
  body += text(infoX, avatarY + 28, fitText(`@${user.login}`, infoW, 11), {
    size: 11,
    fill: theme.title,
    mono: true,
  });
  const bio = user.bio
    ? truncateText(user.bio, Math.max(16, Math.floor(infoW / 5.6)))
    : `${stats.accountAgeYears}+ ${t(o.locale, "days")}`;
  body += text(infoX, avatarY + 44, bio, { size: 10, fill: mutedOf(theme) });
  body += `</g>`;

  const rowY = 116;
  body += `<g class="rp-fade rp-d2"><line x1="${pad}" y1="${rowY}" x2="${W - pad}" y2="${rowY}" stroke="${panelBorderOf(theme)}" stroke-width="1"/>`;
  const items: Array<{ label: string; value: string }> = [
    { label: t(o.locale, "followers"), value: fmt(o, user.followers) },
    { label: t(o.locale, "following"), value: fmt(o, user.following) },
    { label: t(o.locale, "repositories"), value: fmt(o, user.publicRepos) },
    { label: t(o.locale, "stars"), value: fmt(o, stats.stars) },
  ];
  const colW = (W - pad * 2) / items.length;
  items.forEach((item, index) => {
    const cx = pad + index * colW;
    body += text(cx, rowY + 24, fitText(item.value, colW - 8, 15), {
      size: 15,
      weight: 700,
      fill: theme.text,
    });
    body += text(cx, rowY + 39, fitText(item.label, colW - 8, 9), {
      size: 9,
      fill: mutedOf(theme),
    });
  });
  body += `</g>`;

  body += footer(o, {
    width: W,
    height: H,
    left: `${t(o.locale, "memberSince")} ${formatMonthYear(user.createdAt, o.locale)}`,
  });
  return frame(o, { width: W, height: H, label: `${displayName} GitHub profile`, body });
}

export function renderStatsCard(
  profile: PublicProfile,
  o: RenderOptions,
  analytics: RepoAnalytics[] = [],
): string {
  if (o.layout === "minimal") return renderProfileCard(profile, o);

  const theme = o.theme;
  const totals = connectedTotals(analytics);
  const metrics = selectMetrics(o, totals, o.layout);
  const tiles = buildTiles(profile, o, totals, metrics);
  const isCompact = o.layout === "compact";
  const isDetailed = o.layout === "detailed";
  const naturalW = isCompact ? 440 : isDetailed ? 680 : 560;
  const W = widthOf(o, naturalW);
  const pad = 24;
  // Pick a column count that avoids a lonely tile on the final row.
  const metricCount = metrics.length;
  let cols: number;
  if (isCompact) cols = 3;
  else if (isDetailed) cols = W >= 640 ? 4 : W >= 420 ? 3 : 2;
  else if (W < 460) cols = metricCount <= 3 ? Math.max(1, metricCount) : 2;
  else if (metricCount >= 5) cols = 3;
  else if (metricCount === 3) cols = 3;
  else cols = Math.max(1, 2);
  const tileH = isCompact ? 64 : 68;
  const tilesY = 66;
  const grid = tileGrid(o, tiles, { x: pad, y: tilesY, width: W - pad * 2, cols, tileH, gap: 10 });
  let body = header(o, {
    title: o.title ?? t(o.locale, "githubAnalytics"),
    subtitle: `@${profile.user.login}${profile.user.name ? ` · ${profile.user.name}` : ""} · ${t(o.locale, "memberSince")} ${formatMonthYear(profile.user.createdAt, o.locale)}`,
    width: W,
    pad,
    rightLabel: totals
      ? totals.isDemo
        ? t(o.locale, "demoData")
        : t(o.locale, "connected")
      : t(o.locale, "publicStats"),
    rightFill: totals ? withAlpha(totals.isDemo ? theme.accent3 : theme.positive, 0.12) : undefined,
    rightText: totals ? (totals.isDemo ? theme.accent3 : theme.positive) : undefined,
  });
  body += grid.svg;

  let naturalH = tilesY + grid.height + 36;
  if (isDetailed) {
    const panelY = tilesY + grid.height + 10;
    const panelH = 78;
    const panelW = W - pad * 2;
    const topRepo = profile.stats.topRepos[0];
    const topLang = profile.stats.languageCounts[0];
    const impact = computeImpactScore({
      stars: profile.stats.stars,
      forks: profile.stats.forks,
      followers: profile.user.followers,
      publicRepos: profile.user.publicRepos,
    });
    body += `<g class="rp-fade rp-d2"><rect x="${pad}" y="${n(panelY)}" width="${n(panelW)}" height="${panelH}" rx="10" fill="${panelOf(theme)}" stroke="${panelBorderOf(theme)}" stroke-width="1"/>`;
    const colW = panelW / 3;
    const cells = [
      {
        label: t(o.locale, "topRepos"),
        value: topRepo ? topRepo.name : "—",
        sub: topRepo ? `★ ${fmt(o, topRepo.stars)}` : "",
      },
      {
        label: t(o.locale, "languages"),
        value: topLang ? topLang.name : "—",
        sub: topLang ? `${Math.round(topLang.percent)}%` : "",
      },
    ];
    cells.forEach((cell, index) => {
      const cx = pad + 14 + index * colW;
      body += text(cx, panelY + 20, cell.label, { size: 9, weight: 600, fill: mutedOf(theme) });
      body += text(cx, panelY + 40, fitText(cell.value, colW - 24, 12.5), {
        size: 12.5,
        weight: 700,
        fill: theme.text,
      });
      body += text(cx, panelY + 57, cell.sub, { size: 9.5, fill: faintOf(theme) });
    });
    const ix = pad + 14 + 2 * colW;
    body += text(ix, panelY + 20, t(o.locale, "impactScore"), {
      size: 9,
      weight: 600,
      fill: mutedOf(theme),
    });
    if (o.rank) {
      body += text(ix, panelY + 40, `${impact.score} / 100`, {
        size: 12.5,
        weight: 700,
        fill: theme.text,
      });
      body += text(ix, panelY + 57, t(o.locale, `impactTier_${impact.tier}` as LabelKey), {
        size: 9.5,
        fill: theme.title,
      });
    } else {
      body += text(ix, panelY + 40, `${profile.stats.accountAgeYears} ${t(o.locale, "days")}`, {
        size: 12.5,
        weight: 700,
        fill: theme.text,
      });
      body += text(ix, panelY + 57, t(o.locale, "accountAge"), { size: 9.5, fill: faintOf(theme) });
    }
    body += `</g>`;
    naturalH = panelY + panelH + 34;
  }

  const H = finalHeight(o, naturalH);
  let leftFooter: string;
  if (totals) {
    const since = totals.since
      ? t(o.locale, "lifetimeSince", { date: formatLongDate(totals.since, o.locale) })
      : t(o.locale, "connectedData");
    leftFooter = `${totals.isDemo ? `${t(o.locale, "demoData")} · ` : ""}${since} · ${t(o.locale, "dailyUniquesNote")}`;
  } else {
    leftFooter = `${t(o.locale, "publicData")} · ${t(o.locale, "accountAge")} ${profile.stats.accountAgeYears} ${t(o.locale, "days")}`;
  }
  body += footer(o, { width: W, height: H, left: leftFooter, pad });
  return frame(o, {
    width: W,
    height: H,
    label: `${t(o.locale, "githubAnalytics")} for ${profile.user.login}`,
    body,
  });
}

export function renderStarsForksCard(profile: PublicProfile, o: RenderOptions): string {
  const theme = o.theme;
  const W = widthOf(o, 500);
  const pad = 24;
  const tiles: Tile[] = [
    {
      label: t(o.locale, "stars"),
      value: fmt(o, profile.stats.stars),
      sub: t(o.locale, "publicData"),
      icon: "star",
      accent: theme.accent3,
    },
    {
      label: t(o.locale, "forks"),
      value: fmt(o, profile.stats.forks),
      sub: t(o.locale, "publicData"),
      icon: "fork",
      accent: theme.accent2,
    },
  ];
  const grid = tileGrid(o, tiles, {
    x: pad,
    y: 66,
    width: W - pad * 2,
    cols: 2,
    tileH: 86,
    gap: 10,
  });
  const noteY = 66 + grid.height + 22;
  const own = profile.repos.filter((repo) => !repo.isFork);
  const avg = own.length > 0 ? profile.stats.stars / own.length : 0;
  const top = profile.stats.topRepos[0];
  const note = `${own.length} ${t(o.locale, "repositories")} · ${fmt(o, Math.round(avg))} ★ avg${top ? ` · ${top.name}` : ""}`;
  const naturalH = noteY + 30;
  const H = finalHeight(o, naturalH);
  let body = header(o, {
    title: o.title ?? t(o.locale, "starsAndForks"),
    subtitle: `@${profile.user.login} · ${t(o.locale, "publicData")}`,
    width: W,
    pad,
  });
  body += grid.svg;
  body += `<g class="rp-fade rp-d2">${text(pad, noteY, fitText(note, W - pad * 2, 10), { size: 10, fill: mutedOf(theme) })}</g>`;
  body += footer(o, {
    width: W,
    height: H,
    left: `${t(o.locale, "memberSince")} ${formatMonthYear(profile.user.createdAt, o.locale)}`,
    pad,
  });
  return frame(o, {
    width: W,
    height: H,
    label: `${t(o.locale, "starsAndForks")} for ${profile.user.login}`,
    body,
  });
}

function formatBytes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0 B";
  if (value < 1024) return `${Math.round(value)} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  return `${(value / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export function renderLanguagesCard(
  breakdown: LanguageBreakdown,
  o: RenderOptions,
  username: string,
): string {
  const theme = o.theme;
  const W = widthOf(o, 500);
  const pad = 24;
  const items = breakdown.items.slice(0, 6);
  const rowH = 32;
  const rowsTop = 68;
  const naturalH = rowsTop + Math.max(1, items.length) * rowH + 38;
  const H = finalHeight(o, naturalH);
  let body = header(o, {
    title: o.title ?? t(o.locale, "languages"),
    subtitle: `@${username} · ${breakdown.source === "bytes" ? t(o.locale, "byBytes") : t(o.locale, "byRepoCount")}`,
    width: W,
    pad,
  });
  if (items.length === 0) {
    body += `<g class="rp-fade rp-d1">${text(
      W / 2,
      rowsTop + 42,
      "No language data available for public repositories.",
      {
        size: 11,
        fill: mutedOf(theme),
        anchor: "middle",
      },
    )}</g>`;
  } else {
    items.forEach((item, index) => {
      const y = rowsTop + index * rowH;
      const name = item.name === "Other" ? t(o.locale, "other") : item.name;
      const valueLabel = `${item.percent.toFixed(1)}%`;
      const valueText =
        breakdown.source === "bytes"
          ? `${formatBytes(item.value)} · ${valueLabel}`
          : `${Math.round(item.value)} ${t(o.locale, "repositories")} · ${valueLabel}`;
      body += `<g class="rp-fade ${index % 2 === 1 ? "rp-d1" : ""}">`;
      body += `<circle cx="${pad + 4}" cy="${y + 3}" r="4" fill="${escapeXml(item.color)}"/>`;
      body += text(pad + 16, y + 7, fitText(name, W - pad * 2 - 150, 11.5), {
        size: 11.5,
        weight: 600,
        fill: theme.text,
      });
      body += text(W - pad, y + 7, fitText(valueText, 170, 9.5), {
        size: 9.5,
        fill: mutedOf(theme),
        anchor: "end",
        mono: true,
      });
      body += progressBar(
        pad,
        y + 14,
        W - pad * 2,
        6,
        item.percent,
        item.color,
        mixHex(theme.background, theme.text, 0.09),
      );
      body += `</g>`;
    });
  }
  body += footer(o, { width: W, height: H, left: t(o.locale, "publicData"), pad });
  return frame(o, {
    width: W,
    height: H,
    label: `${t(o.locale, "languages")} for ${username}`,
    body,
  });
}

export function renderImpactCard(profile: PublicProfile, o: RenderOptions): string {
  const theme = o.theme;
  const W = widthOf(o, 540);
  const pad = 24;
  const naturalH = 254;
  const H = finalHeight(o, naturalH);
  const impact = computeImpactScore({
    stars: profile.stats.stars,
    forks: profile.stats.forks,
    followers: profile.user.followers,
    publicRepos: profile.user.publicRepos,
  });
  const cx = pad + 52;
  const cy = 148;
  const r = 38;
  const circumference = 2 * Math.PI * r;
  const dash = (circumference * impact.score) / 100;
  const tierName = t(o.locale, `impactTier_${impact.tier}` as LabelKey);
  const tierColor =
    impact.tier === "luminary"
      ? theme.accent3
      : impact.tier === "maintainer"
        ? theme.title
        : impact.tier === "builder"
          ? theme.accent
          : mutedOf(theme);

  let body = header(o, {
    title: o.title ?? t(o.locale, "impactScore"),
    subtitle: `@${profile.user.login} · ${t(o.locale, "impactFormula")}`,
    width: W,
    pad,
  });
  body += `<g class="rp-fade rp-d1">`;
  body += `<circle cx="${cx}" cy="${cy}" r="${r}" stroke="${mixHex(theme.background, theme.text, 0.1)}" stroke-width="9" fill="none"/>`;
  body += `<circle cx="${cx}" cy="${cy}" r="${r}" stroke="${escapeXml(theme.title)}" stroke-width="9" stroke-linecap="round" fill="none" stroke-dasharray="${n(dash)} ${n(circumference)}" transform="rotate(-90 ${cx} ${cy})"/>`;
  body += text(cx, cy + 7, String(impact.score), {
    size: 26,
    weight: 700,
    fill: theme.text,
    anchor: "middle",
  });
  body += text(cx, cy + 23, "/ 100", { size: 9.5, fill: mutedOf(theme), anchor: "middle" });
  body += `</g>`;

  const rx = pad + 116;
  const rightEdge = W - pad;
  body += `<g class="rp-fade rp-d1">`;
  const tierPill = pill(rx, 80, `${tierName} · ${t(o.locale, "rankLabel")}`, {
    fill: withAlpha(tierColor, 0.13),
    textColor: tierColor,
    stroke: withAlpha(tierColor, 0.3),
  });
  body += tierPill.svg;
  const labels: Record<string, string> = {
    stars: `${t(o.locale, "stars")} × 3`,
    forks: `${t(o.locale, "forks")} × 5`,
    followers: `${t(o.locale, "followers")} × 2`,
    repos: `${t(o.locale, "publicRepos")} × 1`,
  };
  impact.components.forEach((component, index) => {
    const y = 124 + index * 22;
    body += text(rx, y, labels[component.key] ?? component.key, {
      size: 10.5,
      fill: mutedOf(theme),
    });
    const detail = `${fmt(o, component.value)}  →  ${fmt(o, component.weighted)}`;
    body += text(rightEdge, y, fitText(detail, Math.max(60, rightEdge - rx - 92), 10), {
      size: 10,
      fill: theme.text,
      anchor: "end",
      mono: true,
    });
  });
  body += `</g>`;
  const formulaY = 222;
  body += `<g class="rp-fade rp-d2">${text(
    pad,
    formulaY,
    fitText(
      "score = 100 × raw ÷ (raw + 250) · raw = 3×stars + 5×forks + 2×followers + 1×repos",
      W - pad * 2,
      9,
    ),
    {
      size: 9,
      fill: faintOf(theme),
    },
  )}</g>`;
  body += footer(o, { width: W, height: H, left: t(o.locale, "publicData"), pad });
  return frame(o, {
    width: W,
    height: H,
    label: `${t(o.locale, "impactScore")} for ${profile.user.login}`,
    body,
  });
}
