import QRCode from "qrcode";
import {
  formatLongDate,
  formatPercent,
  formatShortDate,
  isRtlLocale,
  localeTag,
} from "@/lib/format";
import { t } from "@/lib/i18n";
import type { PublicProfile, PublicRepoSummary, RepoAnalytics } from "@/lib/analytics/types";
import {
  buildHiddenGems,
  buildMostCloned,
  buildStreakFromAnalytics,
  buildTrending,
  buildYearReview,
  computeDiscoveryScore,
  portfolioTopRepos,
  type DiscoveryScore,
} from "@/lib/analytics/extras";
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
  type RenderOptions,
  type Tile,
} from "@/lib/svg/core";

function displayName(value: string): string {
  return value.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
}

function monthLabel(
  locale: string,
  monthIndex: number,
  style: "short" | "narrow" = "short",
): string {
  try {
    return new Intl.DateTimeFormat(localeTag(locale), { month: style, timeZone: "UTC" }).format(
      new Date(Date.UTC(2024, monthIndex, 1)),
    );
  } catch {
    return String(monthIndex + 1);
  }
}

function deltaColor(o: RenderOptions, value: number | null): string {
  if (value === null) return mutedOf(o.theme);
  if (value > 0) return o.theme.positive;
  if (value < 0) return o.theme.negative;
  return mutedOf(o.theme);
}

function sparkline(
  values: number[],
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
): string {
  if (values.length < 2) return "";
  const max = Math.max(1, ...values);
  const step = width / Math.max(1, values.length - 1);
  const points = values.map((value, index) => {
    const px = x + index * step;
    const py = y + height - (Math.max(0, value) / max) * height;
    return `${n(px)},${n(py)}`;
  });
  const area = `${n(x)},${n(y + height)} ${points.join(" ")} ${n(x + width)},${n(y + height)}`;
  return `<polygon points="${area}" fill="${escapeXml(color)}" opacity="0.12"/><polyline points="${points.join(" ")}" fill="none" stroke="${escapeXml(color)}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>`;
}

function bar(
  x: number,
  y: number,
  width: number,
  height: number,
  percent: number,
  fill: string,
  track = "rgba(255,255,255,0.06)",
): string {
  const clamped = Math.max(0, Math.min(100, percent));
  return `<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}" rx="${n(height / 2)}" fill="${escapeXml(track)}"/><rect x="${n(x)}" y="${n(y)}" width="${n(Math.max(clamped > 0 ? height : 0, (width * clamped) / 100))}" height="${n(height)}" rx="${n(height / 2)}" fill="${escapeXml(fill)}"/>`;
}

function demoBadge(analytics: RepoAnalytics[]): boolean {
  return analytics.length > 0 && analytics.every((item) => item.snapshot.isDemo);
}

// ---------------------------------------------------------------------------
// Trending
// ---------------------------------------------------------------------------

export function renderTrendingCard(
  profile: PublicProfile,
  analytics: RepoAnalytics[],
  o: RenderOptions,
): string {
  const theme = o.theme;
  const pad = 24;
  const W = widthOf(o, 560);
  const items = buildTrending(profile, analytics, Math.min(o.limit || 5, 6));
  if (items.length === 0) {
    return emptyState(o, {
      width: W,
      height: 220,
      title: t(o.locale, "trendingTitle"),
      message: t(o.locale, "noDataBody"),
      icon: "trend",
    });
  }
  const traffic = items[0]!.source === "traffic";
  const rowH = 48;
  const listTop = 64;
  const naturalH = listTop + items.length * rowH + 22;
  const H = finalHeight(o, Math.max(naturalH, 180));
  let body = header(o, {
    title: o.title ?? t(o.locale, "trendingTitle"),
    subtitle: `@${profile.user.login} · ${traffic ? t(o.locale, "trendingSubtitle") : t(o.locale, "publicMomentum")}`,
    width: W,
    pad,
    rightLabel: traffic
      ? demoBadge(analytics)
        ? t(o.locale, "demoData")
        : t(o.locale, "connected")
      : t(o.locale, "publicData"),
    rightFill: traffic && demoBadge(analytics) ? withAlpha(theme.accent3, 0.12) : undefined,
    rightText: traffic && demoBadge(analytics) ? theme.accent3 : undefined,
  });

  items.forEach((item, index) => {
    const y = listTop + index * rowH;
    if (index > 0) {
      body += `<line x1="${pad}" y1="${n(y)}" x2="${n(W - pad)}" y2="${n(y)}" stroke="${panelBorderOf(theme)}" stroke-width="1"/>`;
    }
    body += `<g class="rp-fade">`;
    body += text(pad + 4, y + 29, String(index + 1), {
      size: 11,
      weight: 700,
      fill: index === 0 ? theme.accent3 : mutedOf(theme),
      mono: true,
    });
    body += text(pad + 26, y + 21, fitText(item.name, W - pad * 2 - 220, 12.5), {
      size: 12.5,
      weight: 600,
      fill: theme.text,
    });
    const sub = traffic
      ? `${fitText(item.fullName, 160, 9.5)} · ${t(o.locale, "stars")} ${fmt(o, item.stars)}`
      : `${fitText(item.fullName, 200, 9.5)}`;
    body += text(pad + 26, y + 36, sub, { size: 9.5, fill: mutedOf(theme) });
    if (traffic) {
      const sparkW = W >= 460 ? 96 : 64;
      const sparkX = W - pad - sparkW - 96;
      if (sparkW > 40 && item.spark.some((value) => value > 0)) {
        body += sparkline(
          item.spark,
          sparkX,
          y + 14,
          sparkW,
          20,
          index === 0 ? theme.title : theme.accent2,
        );
      }
    }
    body += text(W - pad - 4, y + 21, fmt(o, item.metricValue), {
      size: 13,
      weight: 700,
      fill: theme.text,
      anchor: "end",
      mono: true,
    });
    const caption = traffic
      ? item.growthPercent !== null
        ? formatPercent(item.growthPercent, o.locale)
        : t(o.locale, "last14Days")
      : `${fmt(o, item.stars)} ${t(o.locale, "stars").toLowerCase()}`;
    body += text(W - pad - 4, y + 36, caption, {
      size: 9.5,
      fill:
        traffic && item.growthPercent !== null ? deltaColor(o, item.growthPercent) : faintOf(theme),
      anchor: "end",
    });
    body += `</g>`;
  });

  body += footer(o, {
    width: W,
    height: H,
    pad,
    left: traffic ? t(o.locale, "last14Days") : t(o.locale, "publicData"),
  });
  return frame(o, {
    width: W,
    height: H,
    label: `${t(o.locale, "trendingTitle")} for ${profile.user.login}`,
    body,
  });
}

// ---------------------------------------------------------------------------
// Most cloned
// ---------------------------------------------------------------------------

export function renderMostClonedCard(
  analytics: RepoAnalytics[],
  owner: string | undefined,
  o: RenderOptions,
): string {
  const W = widthOf(o, 560);
  const theme = o.theme;
  const pad = 24;
  const { repos, totalClones, totalUniqueClones, recentClones } = buildMostCloned(
    analytics,
    Math.min(o.limit || 5, 6),
  );
  if (repos.length === 0 || totalClones === 0) {
    return emptyState(o, {
      width: W,
      height: 220,
      title: t(o.locale, "noClonesTitle"),
      message: `${t(o.locale, "noTrafficBody")} ${t(o.locale, "noTrafficHint")}`,
      icon: "clone",
    });
  }
  const tiles: Tile[] = [
    {
      label: t(o.locale, "clones"),
      value: fmt(o, totalClones),
      sub: t(o.locale, "allTime"),
      icon: "clone",
      accent: theme.accent2,
    },
    {
      label: t(o.locale, "dailyCloneUniques"),
      value: fmt(o, totalUniqueClones),
      sub: t(o.locale, "perDay"),
      icon: "users",
      accent: theme.accent3,
    },
    {
      label: t(o.locale, "lastDays", { n: 30 }),
      value: fmt(o, recentClones),
      sub: t(o.locale, "clones"),
      icon: "trend",
      accent: theme.title,
    },
  ];
  const grid = tileGrid(o, tiles, {
    x: pad,
    y: 64,
    width: W - pad * 2,
    cols: 3,
    tileH: 70,
    gap: 10,
  });
  const listTop = 64 + grid.height + 16;
  const rowH = 36;
  const naturalH = listTop + repos.length * rowH + 34;
  const H = finalHeight(o, naturalH);
  const maxClones = Math.max(1, ...repos.map((item) => item.clones));
  let body = header(o, {
    title: o.title ?? t(o.locale, "mostCloned"),
    subtitle: `${owner ?? analytics[0]?.owner ?? ""} · ${repos.length} ${t(o.locale, "repositories").toLowerCase()}`,
    width: W,
    pad,
    rightLabel: demoBadge(analytics) ? t(o.locale, "demoData") : t(o.locale, "connected"),
    rightFill: demoBadge(analytics) ? withAlpha(theme.accent3, 0.12) : undefined,
    rightText: demoBadge(analytics) ? theme.accent3 : undefined,
  });
  body += grid.svg;
  repos.forEach((repo, index) => {
    const y = listTop + index * rowH;
    const barX = pad + 18;
    const barW = W - pad * 2 - 18 - 118;
    body += `<g class="rp-fade">`;
    body += text(pad + 2, y + 15, String(index + 1), {
      size: 10,
      weight: 700,
      fill: index === 0 ? theme.accent2 : mutedOf(theme),
      mono: true,
    });
    body += text(barX, y + 12, fitText(repo.name, barW - 6, 11), {
      size: 11,
      weight: 600,
      fill: theme.text,
    });
    body += bar(
      barX,
      y + 18,
      barW,
      6,
      (repo.clones / maxClones) * 100,
      index === 0 ? theme.accent2 : theme.title,
    );
    body += text(W - pad - 2, y + 12, fmt(o, repo.clones), {
      size: 11.5,
      weight: 700,
      fill: theme.text,
      anchor: "end",
      mono: true,
    });
    body += text(
      W - pad - 2,
      y + 25,
      `${repo.sharePercent}% · +${fmt(o, repo.recentClones)} / 30d`,
      {
        size: 9,
        fill: faintOf(theme),
        anchor: "end",
      },
    );
    body += `</g>`;
  });
  body += footer(o, {
    width: W,
    height: H,
    pad,
    left: `${demoBadge(analytics) ? `${t(o.locale, "demoData")} · ` : ""}${t(o.locale, "dailyUniquesNote")}`,
  });
  return frame(o, { width: W, height: H, label: t(o.locale, "mostCloned"), body });
}

// ---------------------------------------------------------------------------
// Hidden gems
// ---------------------------------------------------------------------------

export function renderHiddenGemsCard(
  analytics: RepoAnalytics[],
  owner: string | undefined,
  o: RenderOptions,
): string {
  const W = widthOf(o, 560);
  const theme = o.theme;
  const pad = 24;
  const gems = buildHiddenGems(analytics, { limit: Math.min(o.limit || 5, 6) });
  if (gems.length === 0) {
    return emptyState(o, {
      width: W,
      height: 220,
      title: t(o.locale, "noGemsTitle"),
      message: analytics.length === 0 ? t(o.locale, "noTrafficBody") : t(o.locale, "noGemsBody"),
      icon: "star",
    });
  }
  const rowH = 56;
  const listTop = 64;
  const naturalH = listTop + gems.length * rowH + 24;
  const H = finalHeight(o, naturalH);
  let body = header(o, {
    title: o.title ?? t(o.locale, "hiddenGemsTitle"),
    subtitle: `${owner ?? analytics[0]?.owner ?? ""} · ${t(o.locale, "hiddenGemsSubtitle")}`,
    width: W,
    pad,
    rightLabel: demoBadge(analytics) ? t(o.locale, "demoData") : t(o.locale, "connected"),
  });
  gems.forEach((gem, index) => {
    const y = listTop + index * rowH;
    if (index > 0) {
      body += `<line x1="${pad}" y1="${n(y)}" x2="${n(W - pad)}" y2="${n(y)}" stroke="${panelBorderOf(theme)}" stroke-width="1"/>`;
    }
    body += `<g class="rp-fade">`;
    body += `<rect x="${pad}" y="${n(y + 14)}" width="28" height="28" rx="8" fill="${withAlpha(theme.accent3, 0.14)}"/>`;
    body += iconSvg("star", pad + 7, y + 21, 14, theme.accent3, 2.2);
    body += text(pad + 38, y + 22, fitText(gem.name, W - pad * 2 - 200, 12.5), {
      size: 12.5,
      weight: 600,
      fill: theme.text,
    });
    const sub = gem.description
      ? fitText(gem.description, W - pad * 2 - 200, 9.5)
      : `${gem.stars} ${t(o.locale, "stars").toLowerCase()} · ${gem.clones} ${t(o.locale, "clones").toLowerCase()}`;
    body += text(pad + 38, y + 38, sub, { size: 9.5, fill: mutedOf(theme) });
    body += text(W - pad - 2, y + 21, fmt(o, gem.views), {
      size: 12,
      weight: 700,
      fill: theme.text,
      anchor: "end",
      mono: true,
    });
    body += text(
      W - pad - 2,
      y + 36,
      `${gem.viewsPerStar} ${t(o.locale, "viewsPerStar")} · ${gem.stars}★`,
      {
        size: 9.5,
        fill: theme.accent3,
        anchor: "end",
      },
    );
    body += `</g>`;
  });
  body += footer(o, {
    width: W,
    height: H,
    pad,
    left: `${t(o.locale, "underrated")} · ${demoBadge(analytics) ? `${t(o.locale, "demoData")} · ` : ""}${t(o.locale, "lifetimeViews")}`,
  });
  return frame(o, { width: W, height: H, label: t(o.locale, "hiddenGemsTitle"), body });
}

// ---------------------------------------------------------------------------
// Year in review
// ---------------------------------------------------------------------------

export function renderYearReviewCard(
  analytics: RepoAnalytics[],
  owner: string | undefined,
  year: number,
  o: RenderOptions,
): string {
  const W = widthOf(o, 600);
  const theme = o.theme;
  const pad = 24;
  const review = buildYearReview(analytics, year);
  if (review.daysWithData === 0 || review.totals.views === 0) {
    return emptyState(o, {
      width: W,
      height: 220,
      title: t(o.locale, "noYearTitle", { year }),
      message: t(o.locale, "noYearBody"),
      icon: "clock",
    });
  }
  const growth = review.growthPercent;
  const tiles: Tile[] = [
    {
      label: t(o.locale, "views"),
      value: fmt(o, review.totals.views),
      sub:
        growth !== null
          ? `${formatPercent(growth, o.locale)} ${t(o.locale, "vsLastYear", { year: year - 1 })}`
          : t(o.locale, "connectedData"),
      icon: "eye",
      accent: theme.title,
    },
    {
      label: t(o.locale, "clones"),
      value: fmt(o, review.totals.clones),
      sub: `${fmt(o, review.totals.uniqueClones)} ${t(o.locale, "unique").toLowerCase()}`,
      icon: "clone",
      accent: theme.accent2,
    },
    {
      label: t(o.locale, "bestMonth"),
      value: review.bestMonth ? monthLabel(o.locale, review.bestMonth.month - 1) : "—",
      sub: review.bestMonth
        ? `${fmt(o, review.bestMonth.views)} ${t(o.locale, "views").toLowerCase()}`
        : "",
      icon: "trend",
      accent: theme.accent3,
    },
    {
      label: t(o.locale, "longestStreak"),
      value: `${review.longestStreak} ${t(o.locale, "days")}`,
      sub: `${review.activeDays} ${t(o.locale, "activeDays").toLowerCase()}`,
      icon: "flame",
      accent: theme.accent2,
    },
  ];
  const cols = W >= 520 ? 4 : 2;
  const grid = tileGrid(o, tiles, { x: pad, y: 64, width: W - pad * 2, cols, tileH: 74, gap: 10 });
  const chartTop = 64 + grid.height + 18;
  const chartH = 86;
  const stripTop = chartTop + chartH + 26;
  const naturalH = stripTop + 38 + 26;
  const H = finalHeight(o, naturalH);
  const maxMonth = Math.max(1, ...review.months.map((item) => item.views));
  let body = header(o, {
    title: o.title ?? t(o.locale, "yearReviewTitle", { year }),
    subtitle: `${owner ?? analytics[0]?.owner ?? ""} · ${t(o.locale, "yearReviewSubtitle")}`,
    width: W,
    pad,
    rightLabel: demoBadge(analytics) ? t(o.locale, "demoData") : String(year),
  });
  body += grid.svg;

  body += `<g class="rp-fade rp-d2">`;
  const chartX = pad;
  const chartW = W - pad * 2;
  const gap = Math.max(4, Math.floor(chartW / 80));
  const barW = (chartW - gap * 11) / 12;
  for (let index = 0; index < 12; index += 1) {
    const item = review.months[index]!;
    const h = (item.views / maxMonth) * chartH;
    const x = chartX + index * (barW + gap);
    const y = chartTop + chartH - h;
    body += `<rect x="${n(x)}" y="${n(y)}" width="${n(barW)}" height="${n(Math.max(2, h))}" rx="3" fill="${escapeXml(index + 1 === review.bestMonth?.month ? theme.accent3 : withAlpha(theme.title, 0.45))}"/>`;
    body += text(x + barW / 2, chartTop + chartH + 14, monthLabel(o.locale, index, "narrow"), {
      size: 8.5,
      fill: faintOf(theme),
      anchor: "middle",
    });
  }
  body += `</g>`;

  body += `<g class="rp-fade rp-d2"><rect x="${pad}" y="${n(stripTop)}" width="${n(W - pad * 2)}" height="38" rx="9" fill="${panelOf(theme)}" stroke="${panelBorderOf(theme)}" stroke-width="1"/>`;
  const topText = review.topRepo
    ? `${t(o.locale, "topRepository")}: ${fitText(review.topRepo.fullName, chartW * 0.45, 10)} · ${fmt(o, review.topRepo.views)}`
    : `${t(o.locale, "views")}: ${fmt(o, review.totals.views)}`;
  body += text(pad + 12, stripTop + 23, topText, { size: 10, fill: mutedOf(theme) });
  const dayText = review.busiestDay
    ? `${t(o.locale, "busiestDay")}: ${formatShortDate(review.busiestDay.date, o.locale)} · ${fmt(o, review.busiestDay.views)}`
    : "";
  body += text(W - pad - 12, stripTop + 23, dayText, {
    size: 10,
    fill: mutedOf(theme),
    anchor: "end",
  });
  body += `</g>`;

  body += footer(o, {
    width: W,
    height: H,
    pad,
    left: `${t(o.locale, "collectedDays", { n: review.daysWithData })} · ${demoBadge(analytics) ? `${t(o.locale, "demoData")} · ` : ""}${t(o.locale, "dailyUniquesNote")}`,
  });
  return frame(o, { width: W, height: H, label: t(o.locale, "yearReviewTitle", { year }), body });
}

// ---------------------------------------------------------------------------
// Streak
// ---------------------------------------------------------------------------

export function renderStreakCard(
  analytics: RepoAnalytics[],
  owner: string | undefined,
  scope: string | undefined,
  o: RenderOptions,
): string {
  const W = widthOf(o, 520);
  const theme = o.theme;
  const pad = 24;
  const summary = buildStreakFromAnalytics(analytics);
  if (
    analytics.length === 0 ||
    summary.totalDays === 0 ||
    (summary.activeDays === 0 && summary.longest === 0)
  ) {
    return emptyState(o, {
      width: W,
      height: 220,
      title: t(o.locale, "noStreakTitle"),
      message: analytics.length === 0 ? t(o.locale, "noTrafficBody") : t(o.locale, "noStreakBody"),
      icon: "flame",
    });
  }
  const tiles: Tile[] = [
    {
      label: t(o.locale, "longestStreak"),
      value: `${summary.longest} ${t(o.locale, "days")}`,
      sub: t(o.locale, "highest"),
      icon: "flame",
      accent: theme.accent2,
    },
    {
      label: t(o.locale, "activeDays"),
      value: String(summary.activeDays),
      sub: `${summary.totalDays} ${t(o.locale, "days")}`,
      icon: "check",
      accent: theme.accent3,
    },
    {
      label: t(o.locale, "last14Days"),
      value: `${summary.strip.filter((day) => day.active).length}/14`,
      sub: t(o.locale, "days"),
      icon: "pulse",
      accent: theme.title,
    },
  ];
  const grid = tileGrid(o, tiles, {
    x: pad,
    y: 118,
    width: W - pad * 2,
    cols: 3,
    tileH: 70,
    gap: 10,
  });
  const stripTop = 118 + grid.height + 16;
  const cellGap = 4;
  const cellW = (W - pad * 2 - cellGap * 13) / 14;
  const naturalH = stripTop + 28 + 26;
  const H = finalHeight(o, naturalH);
  let body = header(o, {
    title: o.title ?? t(o.locale, "streakTitle"),
    subtitle: `${scope ?? owner ?? analytics[0]?.owner ?? ""} · ${t(o.locale, "streakSubtitle")}`,
    width: W,
    pad,
    rightLabel: demoBadge(analytics) ? t(o.locale, "demoData") : t(o.locale, "connected"),
  });
  body += `<g class="rp-fade">`;
  body += `<rect x="${pad}" y="64" width="44" height="44" rx="12" fill="${withAlpha(theme.accent2, 0.14)}"/>`;
  body += iconSvg("flame", pad + 10, 74, 24, theme.accent2, 2);
  body += text(pad + 56, 94, String(summary.current), { size: 34, weight: 700, fill: theme.text });
  body += text(
    pad + 56 + Math.max(24, String(summary.current).length * 21),
    92,
    t(o.locale, "days"),
    {
      size: 12,
      weight: 600,
      fill: mutedOf(theme),
    },
  );
  body += text(pad + 56, 78, t(o.locale, "currentStreak"), {
    size: 10,
    fill: mutedOf(theme),
    weight: 600,
  });
  body += `</g>`;
  body += grid.svg;
  body += `<g class="rp-fade rp-d2">`;
  summary.strip.forEach((day, index) => {
    const x = pad + index * (cellW + cellGap);
    const fill = day.active
      ? withAlpha(
          theme.accent2,
          0.35 +
            Math.min(0.6, day.views / Math.max(1, Math.max(...summary.strip.map((d) => d.views)))) *
              0.5,
        )
      : trackOf(theme);
    body += `<rect x="${n(x)}" y="${n(stripTop)}" width="${n(cellW)}" height="22" rx="5" fill="${fill}"/>`;
  });
  body += text(pad, stripTop + 38, t(o.locale, "last14Days"), { size: 9.5, fill: mutedOf(theme) });
  body += text(
    W - pad,
    stripTop + 38,
    formatShortDate(summary.strip[summary.strip.length - 1]!.date, o.locale),
    {
      size: 9.5,
      fill: faintOf(theme),
      anchor: "end",
    },
  );
  body += `</g>`;
  body += footer(o, { width: W, height: H, pad, left: t(o.locale, "connectedData") });
  return frame(o, {
    width: W,
    height: H,
    label: `${t(o.locale, "streakTitle")} ${summary.current} ${t(o.locale, "days")}`,
    body,
  });
}

// ---------------------------------------------------------------------------
// Discovery score
// ---------------------------------------------------------------------------

export interface DiscoveryCardInput {
  repo: PublicRepoSummary;
  result: DiscoveryScore;
  leaderboard?: Array<{ fullName: string; score: number }>;
  repoCount?: number;
}

export function renderDiscoveryCard(input: DiscoveryCardInput, o: RenderOptions): string {
  const W = widthOf(o, 560);
  const theme = o.theme;
  const pad = 24;
  const { repo, result, leaderboard } = input;
  const signalRowH = 21;
  const signalsH = result.signals.length * signalRowH;
  const contentH = Math.max(148, signalsH + 18);
  const naturalH = 64 + contentH + (leaderboard && leaderboard.length > 0 ? 64 : 0) + 28;
  const H = finalHeight(o, naturalH);
  const accent =
    result.tier === "excellent" || result.tier === "good"
      ? theme.positive
      : result.tier === "fair"
        ? theme.accent3
        : theme.negative;
  const ringX = pad + 48;
  const ringY = 64 + contentH / 2 + 4;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dash = (result.score / 100) * circumference;
  let body = header(o, {
    title: o.title ?? t(o.locale, "discoveryTitle"),
    subtitle: `${repo.fullName} · ${t(o.locale, "discoverySubtitle")}`,
    width: W,
    pad,
    rightLabel: t(o.locale, `scoreTier_${result.tier}`),
    rightFill: withAlpha(accent, 0.14),
    rightText: accent,
  });
  body += `<g class="rp-fade">`;
  body += `<circle cx="${n(ringX)}" cy="${n(ringY)}" r="${radius}" fill="none" stroke="${trackOf(theme)}" stroke-width="8"/>`;
  body += `<circle cx="${n(ringX)}" cy="${n(ringY)}" r="${radius}" fill="none" stroke="${escapeXml(accent)}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${n(dash)} ${n(circumference)}" transform="rotate(-90 ${n(ringX)} ${n(ringY)})"/>`;
  body += text(ringX, ringY + 7, String(result.score), {
    size: 26,
    weight: 700,
    fill: theme.text,
    anchor: "middle",
  });
  body += text(ringX, ringY + 23, `/ 100`, { size: 9, fill: faintOf(theme), anchor: "middle" });
  body += `</g>`;

  const sigX = pad + 112;
  const sigW = W - pad - sigX;
  result.signals.forEach((signal, index) => {
    const y = 64 + 8 + index * signalRowH;
    body += `<g class="rp-fade">`;
    body += text(sigX, y + 9, fitText(signal.detail, sigW - 66, 9.5), {
      size: 9.5,
      fill: mutedOf(theme),
    });
    body += text(W - pad, y + 9, `${signal.points}/${signal.max}`, {
      size: 9.5,
      fill: faintOf(theme),
      anchor: "end",
      mono: true,
    });
    body += bar(
      sigX,
      y + 13,
      sigW,
      4,
      (signal.points / signal.max) * 100,
      index === 0 ? theme.title : accent,
    );
    body += `</g>`;
  });

  if (leaderboard && leaderboard.length > 0) {
    const y = 64 + contentH + 4;
    body += `<line x1="${pad}" y1="${n(y)}" x2="${n(W - pad)}" y2="${n(y)}" stroke="${panelBorderOf(theme)}" stroke-width="1"/>`;
    body += text(pad, y + 18, t(o.locale, "topRepository"), {
      size: 9.5,
      fill: faintOf(theme),
      weight: 600,
    });
    let cursor = pad + 96;
    leaderboard.slice(0, 3).forEach((entry) => {
      const label = `${entry.fullName} ${entry.score}`;
      const maxW = W - pad - cursor;
      if (maxW < 60) return;
      const shown = fitText(label, maxW, 9.5);
      body += text(cursor, y + 18, shown, { size: 9.5, fill: mutedOf(theme) });
      cursor += Math.min(maxW, shown.length * 5.5) + 14;
    });
  }

  body += footer(o, {
    width: W,
    height: H,
    pad,
    left: `${t(o.locale, "publicData")} · ${input.repoCount ?? 1} ${t(o.locale, "repositories").toLowerCase()}`,
  });
  return frame(o, {
    width: W,
    height: H,
    label: `${t(o.locale, "discoveryTitle")} ${result.score} for ${repo.fullName}`,
    body,
  });
}

export function discoveryCardForProfile(profile: PublicProfile): DiscoveryCardInput | null {
  const scored = profile.repos
    .filter((repo) => !repo.isFork)
    .map((repo) => ({ repo, result: computeDiscoveryScore(repo) }))
    .sort((a, b) => b.result.score - a.result.score || b.repo.stars - a.repo.stars);
  const top = scored[0];
  if (!top) return null;
  return {
    repo: top.repo,
    result: top.result,
    leaderboard: scored
      .slice(0, 3)
      .map((item) => ({ fullName: item.repo.fullName, score: item.result.score })),
    repoCount: profile.repos.length,
  };
}

// ---------------------------------------------------------------------------
// QR card
// ---------------------------------------------------------------------------

function qrRects(value: string, boxX: number, boxY: number, boxSize: number): string {
  const created = QRCode.create(value, { errorCorrectionLevel: "M" });
  const size = created.modules.size;
  const data = created.modules.data;
  const quiet = 4;
  const total = size + quiet * 2;
  const cell = boxSize / total;
  let rects = `<rect x="${n(boxX)}" y="${n(boxY)}" width="${n(boxSize)}" height="${n(boxSize)}" rx="10" fill="#ffffff"/>`;
  let path = "";
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (!data[row * size + col]) continue;
      const x = boxX + (col + quiet) * cell;
      const y = boxY + (row + quiet) * cell;
      path += `M${n(x)} ${n(y)}h${n(cell + 0.15)}v${n(cell + 0.15)}h${n(-cell - 0.15)}z`;
    }
  }
  rects += `<path d="${path}" fill="#0b1220"/>`;
  return rects;
}

export function renderQrCard(targetUrl: string, o: RenderOptions): string {
  const W = widthOf(o, 480);
  const theme = o.theme;
  const pad = 24;
  const box = 156;
  const qrX = isRtlLocale(o.locale) ? W - pad - box : pad;
  const detailX = pad + box + 18;
  const detailW = W - detailX - pad;
  const H = finalHeight(o, 264);
  const title = o.title ?? t(o.locale, "qrTitle");
  let body = header(o, {
    title,
    subtitle: t(o.locale, "qrSubtitle"),
    width: W,
    pad,
    rightLabel: "QR",
  });
  const quietY = 66;
  body += `<!--rp-keep--><g class="rp-fade">${qrRects(targetUrl, qrX, quietY, box)}</g><!--/rp-keep-->`;
  const labelText = o.label ?? displayName(targetUrl);
  body += text(detailX, quietY + 26, fitText(labelText, detailW, 14), {
    size: 14,
    weight: 700,
    fill: theme.text,
  });
  const urlLines = (() => {
    const clean = displayName(targetUrl);
    const maxChars = Math.max(10, Math.floor(detailW / (9.5 * 0.56)));
    const chunks: string[] = [];
    for (let index = 0; index < clean.length && chunks.length < 3; index += maxChars) {
      chunks.push(clean.slice(index, index + maxChars));
    }
    return chunks;
  })();
  urlLines.forEach((line, index) => {
    body += text(detailX, quietY + 46 + index * 14, line, {
      size: 9.5,
      fill: mutedOf(theme),
      mono: true,
    });
  });
  const hintY = quietY + 46 + urlLines.length * 14 + 14;
  body += iconSvg("globe", detailX, hintY - 10, 12, theme.title, 2.2);
  body += text(detailX + 18, hintY, t(o.locale, "qrSubtitle"), { size: 10, fill: mutedOf(theme) });
  const sealY = Math.max(quietY + box + 12, hintY + 26);
  body += `<rect x="${pad}" y="${n(sealY)}" width="${n(W - pad * 2)}" height="1" fill="${panelBorderOf(theme)}"/>`;
  body += footer(o, { width: W, height: H, pad, left: t(o.locale, "publicData") });
  return frame(o, { width: W, height: H, label: `${title} ${displayName(targetUrl)}`, body });
}

// ---------------------------------------------------------------------------
// Portfolio
// ---------------------------------------------------------------------------

export function renderPortfolioCard(
  profile: PublicProfile,
  analytics: RepoAnalytics[],
  o: RenderOptions,
): string {
  const W = widthOf(o, 560);
  const theme = o.theme;
  const pad = 24;
  const topRepos = portfolioTopRepos(profile, 3);
  const connectedViews = analytics.reduce((sum, item) => sum + item.snapshot.lifetime.views, 0);
  const tiles: Tile[] = [
    {
      label: t(o.locale, "publicRepos"),
      value: fmt(o, profile.user.publicRepos),
      sub: t(o.locale, "repositories"),
      icon: "repo",
      accent: theme.title,
    },
    {
      label: t(o.locale, "stars"),
      value: fmt(o, profile.stats.stars),
      sub: `${fmt(o, profile.stats.forks)} ${t(o.locale, "forks").toLowerCase()}`,
      icon: "star",
      accent: theme.accent3,
    },
    {
      label: t(o.locale, "followers"),
      value: fmt(o, profile.user.followers),
      sub: `${fmt(o, profile.user.following)} ${t(o.locale, "following").toLowerCase()}`,
      icon: "user",
      accent: theme.accent2,
    },
    {
      label: t(o.locale, "lifetimeViews"),
      value: analytics.length > 0 ? fmt(o, connectedViews) : "—",
      sub:
        analytics.length > 0
          ? demoBadge(analytics)
            ? t(o.locale, "demoData")
            : t(o.locale, "connectedData")
          : t(o.locale, "noTrafficTitle"),
      icon: "eye",
      accent: theme.title,
    },
  ];
  const cols = W >= 480 ? 4 : 2;
  const grid = tileGrid(o, tiles, { x: pad, y: 144, width: W - pad * 2, cols, tileH: 72, gap: 10 });
  const projectsTop = 144 + grid.height + 16;
  const projectRowH = 30;
  const projectsH = topRepos.length > 0 ? 18 + topRepos.length * projectRowH : 0;
  const langTop = projectsTop + projectsH + 10;
  const languageSlices = profile.stats.languageCounts.slice(0, 4);
  const langH = languageSlices.length > 0 ? 36 : 0;
  const connectedStripH = analytics.length > 0 ? 32 : 0;
  const naturalH = langTop + langH + connectedStripH + 14;
  const H = finalHeight(o, naturalH);
  let body = header(o, {
    title: o.title ?? t(o.locale, "portfolioTitle"),
    subtitle: `@${profile.user.login} · ${t(o.locale, "portfolioSubtitle")}`,
    width: W,
    pad,
    rightLabel: t(o.locale, "publicData"),
  });

  const initials = (profile.user.name ?? profile.user.login)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  body += `<g class="rp-fade">`;
  body += `<circle cx="${pad + 27}" cy="95" r="27" fill="${withAlpha(theme.title, 0.16)}" stroke="${withAlpha(theme.title, 0.35)}" stroke-width="1"/>`;
  body += text(pad + 27, 102, initials || "?", {
    size: 20,
    weight: 700,
    fill: theme.title,
    anchor: "middle",
  });
  body += text(
    pad + 66,
    86,
    fitText(profile.user.name ?? profile.user.login, W - pad * 2 - 70, 16),
    { size: 16, weight: 700, fill: theme.text },
  );
  body += text(pad + 66, 103, `@${profile.user.login}`, {
    size: 10.5,
    fill: mutedOf(theme),
    mono: true,
  });
  const meta = [profile.user.location, profile.user.company, profile.user.blog]
    .filter((value): value is string => Boolean(value && value.trim()))
    .join(" · ");
  if (meta) {
    body += text(pad + 66, 119, fitText(meta, W - pad * 2 - 70, 9.5), {
      size: 9.5,
      fill: faintOf(theme),
    });
  }
  body += `</g>`;
  body += grid.svg;

  if (topRepos.length > 0) {
    body += text(pad, projectsTop + 6, t(o.locale, "portfolioTopProjects"), {
      size: 9.5,
      weight: 600,
      fill: faintOf(theme),
    });
    topRepos.forEach((repo, index) => {
      const y = projectsTop + 18 + index * projectRowH;
      body += `<g class="rp-fade">`;
      body += iconSvg("repo", pad, y + 1, 11, theme.title, 2.2);
      body += text(pad + 16, y + 11, fitText(repo.name, W - pad * 2 - 150, 11), {
        size: 11,
        weight: 600,
        fill: theme.text,
      });
      if (repo.language) {
        body += text(W - pad - 96, y + 11, fitText(repo.language, 70, 9.5), {
          size: 9.5,
          fill: mutedOf(theme),
          anchor: "end",
        });
      }
      body += text(W - pad, y + 11, `★ ${fmt(o, repo.stars)} · ⑂ ${fmt(o, repo.forks)}`, {
        size: 9.5,
        fill: faintOf(theme),
        anchor: "end",
      });
      body += `</g>`;
    });
  }

  if (languageSlices.length > 0) {
    let cursor = pad;
    const totalW = W - pad * 2;
    body += `<g class="rp-fade rp-d2">`;
    languageSlices.forEach((slice) => {
      const width = Math.max(2, (totalW * slice.percent) / 100);
      body += `<rect x="${n(cursor)}" y="${n(langTop)}" width="${n(width)}" height="6" fill="${escapeXml(slice.color)}"/>`;
      cursor += width;
    });
    let legendX = pad;
    languageSlices.forEach((slice) => {
      body += `<circle cx="${n(legendX + 3)}" cy="${n(langTop + 20)}" r="3" fill="${escapeXml(slice.color)}"/>`;
      const label = `${slice.name} ${Math.round(slice.percent)}%`;
      body += text(legendX + 10, langTop + 23, fitText(label, 120, 9), {
        size: 9,
        fill: mutedOf(theme),
      });
      legendX += Math.min(130, label.length * 5 + 22);
    });
    body += `</g>`;
  }

  if (analytics.length > 0) {
    const stripY = langTop + langH + 2;
    body += `<g class="rp-fade"><rect x="${pad}" y="${n(stripY)}" width="${n(W - pad * 2)}" height="26" rx="8" fill="${panelOf(theme)}" stroke="${panelBorderOf(theme)}" stroke-width="1"/>`;
    const totalClones = analytics.reduce((sum, item) => sum + item.snapshot.lifetime.clones, 0);
    body += text(
      pad + 10,
      stripY + 17,
      `${t(o.locale, "lifetimeClones")}: ${fmt(o, totalClones)}`,
      { size: 9.5, fill: mutedOf(theme) },
    );
    body += text(
      W - pad - 10,
      stripY + 17,
      `${t(o.locale, "connectedData")} · ${analytics.length} ${t(o.locale, "repositories").toLowerCase()}`,
      { size: 9.5, fill: faintOf(theme), anchor: "end" },
    );
    body += `</g>`;
  }

  body += footer(o, {
    width: W,
    height: H,
    pad,
    left: `${t(o.locale, "memberSince")} ${formatLongDate(profile.user.createdAt, o.locale)}`,
  });
  return frame(o, {
    width: W,
    height: H,
    label: `${t(o.locale, "portfolioTitle")} ${profile.user.login}`,
    body,
  });
}
