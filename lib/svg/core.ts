import type { CardParams } from "@/lib/params";
import { formatNumber, isRtlLocale, truncateText } from "@/lib/format";
import { mixHex, resolveTheme, withAlpha, type Theme } from "@/lib/themes";

export { withAlpha };

export const SANS_FONT = "'Inter', 'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif";
export const MONO_FONT =
  "ui-monospace, 'SFMono-Regular', 'Cascadia Code', 'Segoe UI Mono', Menlo, Consolas, monospace";

export type IconName =
  | "eye"
  | "users"
  | "clone"
  | "star"
  | "fork"
  | "repo"
  | "user"
  | "trend"
  | "link"
  | "file"
  | "pulse"
  | "globe"
  | "alert"
  | "lock"
  | "flame"
  | "code"
  | "check"
  | "arrowUp"
  | "arrowDown"
  | "clock"
  | "award";

export interface RenderOptions {
  theme: Theme;
  width?: number;
  height?: number;
  radius: number;
  hideBorder: boolean;
  animate: boolean;
  icons: boolean;
  locale: string;
  compact: boolean;
  title?: string;
  layout: CardParams["layout"];
  period: number;
  show?: string[];
  hide?: string[];
  rank: boolean;
  limit: number;
  metric?: CardParams["metric"];
  chart: CardParams["chart"];
  type?: CardParams["type"];
  style: CardParams["style"];
  label?: string;
  mode: CardParams["mode"];
  year?: number;
  url?: string;
}

export function escapeXml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function n(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return String(Math.round(value * 100) / 100);
}

export function resolveOptions(params: CardParams): RenderOptions {
  return {
    theme: resolveTheme(params.theme, {
      background: params.bg_color,
      title: params.title_color,
      text: params.text_color,
      border: params.border_color,
    }),
    width: params.width,
    height: params.height,
    radius: params.border_radius,
    hideBorder: params.hide_border,
    animate: params.animation,
    icons: params.icon,
    locale: params.locale,
    compact: params.format !== "full",
    title: params.title,
    layout: params.layout,
    period: params.period,
    show: params.show,
    hide: params.hide,
    rank: params.rank,
    limit: params.limit,
    metric: params.metric,
    chart: params.chart,
    type: params.type,
    style: params.style,
    label: params.label,
    mode: params.mode,
    year: params.year,
    url: params.url,
  };
}

/** Options for error/notice cards where only raw query values are known. */
export function resolveNoticeOptions(input: {
  theme?: string | null;
  locale?: string | null;
  animate?: boolean;
}): RenderOptions {
  const base = resolveTheme(input.theme ?? "github-dark");
  return {
    theme: base,
    radius: 12,
    hideBorder: false,
    animate: false,
    icons: true,
    locale: input.locale ?? "en",
    compact: true,
    layout: "default",
    period: 30,
    rank: true,
    limit: 5,
    chart: "line",
    style: "flat",
    mode: "auto",
  };
}

export function widthOf(o: RenderOptions, natural: number): number {
  return o.width ?? natural;
}

export function heightOf(o: RenderOptions, natural: number): number {
  return o.height ?? natural;
}

/** Never clip content: an explicit height can only add space below the card. */
export function finalHeight(o: RenderOptions, natural: number): number {
  return Math.max(natural, o.height ?? 0);
}

export function fmt(o: RenderOptions, value: number): string {
  return formatNumber(value, o.locale, o.compact);
}

export function mutedOf(theme: Theme): string {
  return mixHex(theme.text, theme.background, 0.36);
}

export function faintOf(theme: Theme): string {
  return mixHex(theme.text, theme.background, 0.58);
}

export function panelOf(theme: Theme): string {
  return mixHex(theme.background, theme.text, theme.dark ? 0.055 : 0.045);
}

export function panelBorderOf(theme: Theme): string {
  return mixHex(theme.background, theme.border, 0.8);
}

export function trackOf(theme: Theme): string {
  return mixHex(theme.background, theme.text, 0.11);
}

/** Truncate `text` so it fits roughly within `maxWidth` pixels. */
export function fitText(text: string, maxWidth: number, fontSize: number, mono = false): string {
  const factor = mono ? 0.61 : 0.56;
  const maxChars = Math.max(1, Math.floor(maxWidth / (fontSize * factor)));
  return truncateText(text, maxChars);
}

export function text(
  x: number,
  y: number,
  content: string,
  attrs: {
    size?: number;
    fill?: string;
    weight?: number | string;
    anchor?: "start" | "middle" | "end";
    mono?: boolean;
    opacity?: number;
    letterSpacing?: number;
  } = {},
): string {
  const {
    size = 12,
    fill = "#ffffff",
    weight = 400,
    anchor = "start",
    mono = false,
    opacity,
    letterSpacing,
  } = attrs;
  const parts = [
    `x="${n(x)}"`,
    `y="${n(y)}"`,
    `font-size="${n(size)}"`,
    `font-weight="${weight}"`,
    `fill="${escapeXml(fill)}"`,
    `font-family="${mono ? MONO_FONT : SANS_FONT}"`,
  ];
  if (anchor !== "start") parts.push(`text-anchor="${anchor}"`);
  if (opacity !== undefined) parts.push(`opacity="${n(opacity)}"`);
  if (letterSpacing !== undefined) parts.push(`letter-spacing="${n(letterSpacing)}"`);
  return `<text ${parts.join(" ")}>${escapeXml(content)}</text>`;
}

const ICON_PATHS: Record<IconName, string> = {
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  users:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  clone:
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  fork: '<circle cx="6" cy="5" r="2.5"/><circle cx="18" cy="5" r="2.5"/><circle cx="12" cy="19" r="2.5"/><path d="M6 7.5v1.5a4 4 0 0 0 4 4h4a4 4 0 0 0 4-4V7.5"/><line x1="12" y1="13" x2="12" y2="16.5"/>',
  repo: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  trend: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  file: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2Z"/><polyline points="14 2 14 8 20 8"/>',
  pulse: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  globe:
    '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z"/>',
  alert:
    '<path d="m21.73 18-8-14a2 2 0 0 0-3.46 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  flame:
    '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  arrowUp: '<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>',
  arrowDown: '<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
};

export function iconSvg(
  name: IconName,
  x: number,
  y: number,
  size: number,
  color: string,
  strokeWidth = 2,
): string {
  return `<svg x="${n(x)}" y="${n(y)}" width="${n(size)}" height="${n(size)}" viewBox="0 0 24 24" fill="none" stroke="${escapeXml(color)}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;
}

export function brandMark(x: number, y: number, size = 26, theme?: Theme): string {
  const fill = theme ? withAlpha(theme.background, 0.9) : "#0d1117";
  return `<g class="rp-fade"><rect x="${n(x)}" y="${n(y)}" width="${n(size)}" height="${n(size)}" rx="${n(size * 0.3)}" fill="url(#rpBrand)" stroke="${escapeXml(fill)}" stroke-width="1"/>${iconSvg("pulse", x + size * 0.2, y + size * 0.2, size * 0.6, fill, 2.4)}</g>`;
}

function animationStyle(o: RenderOptions): string {
  if (!o.animate) return "";
  return `<style>
.rp-fade{animation:rpFade .55s cubic-bezier(.22,1,.36,1) both}
.rp-d1{animation-delay:.06s}.rp-d2{animation-delay:.12s}.rp-d3{animation-delay:.18s}
@keyframes rpFade{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}
@media (prefers-reduced-motion: reduce){.rp-fade{animation:none}}
</style>`;
}

export interface FrameOptions {
  width: number;
  height: number;
  label: string;
  body: string;
  defs?: string;
}

const KEEP_MARKER = /<!--rp-keep-->([\s\S]*?)<!--\/rp-keep-->/g;

function unmirrorTextElement(element: string): string {
  if (!element.startsWith("<text")) return element;
  const attrs = element.slice(0, element.indexOf(">") + 1);
  const xMatch = /\sx="(-?[\d.]+)"/.exec(attrs);
  if (!xMatch) return element;
  const x = Number(xMatch[1]);
  const size = Number(/\sfont-size="([\d.]+)"/.exec(attrs)?.[1] ?? 12);
  const anchor = /\stext-anchor="(start|middle|end)"/.exec(attrs)?.[1] ?? "start";
  const mono = /font-family="[^"]*mono/i.test(attrs);
  const content = element
    .slice(element.indexOf(">") + 1, element.lastIndexOf("</text>"))
    .replace(/&(?:amp|lt|gt|quot|apos);/g, "x");
  const width = Math.max(1, content.length) * size * (mono ? 0.61 : 0.56);
  const center = anchor === "middle" ? x : anchor === "end" ? x - width / 2 : x + width / 2;
  const mirrorTransform = `translate(${n(center * 2)} 0) scale(-1 1)`;
  if (/\stransform="/.test(attrs)) {
    return element.replace(
      /<text([^>]*?)\stransform="([^"]*)"([^>]*?)>/,
      `<text$1 transform="${mirrorTransform} $2"$3>`,
    );
  }
  return element.replace(/<text([^>]*?)>/, `<text$1 transform="${mirrorTransform}">`);
}

/**
 * Mirror card layout for right-to-left locales. Every text node gets an
 * equal-and-opposite transform around its own visual centre so glyphs stay
 * upright and readable. Content wrapped in keep markers (QR codes, embedded
 * code) is left untouched.
 */
export function mirrorBodyForRtl(body: string, width: number): string {
  const parts: string[] = [];
  let lastIndex = 0;
  for (const match of body.matchAll(KEEP_MARKER)) {
    const index = match.index ?? 0;
    const segment = body.slice(lastIndex, index);
    if (segment) {
      parts.push(
        `<g transform="translate(${n(width)} 0) scale(-1 1)">${segment.replace(/<text\b[\s\S]*?<\/text>/g, unmirrorTextElement)}</g>`,
      );
    }
    parts.push(`<g>${match[1]}</g>`);
    lastIndex = index + match[0].length;
  }
  const tail = body.slice(lastIndex);
  if (tail) {
    parts.push(
      `<g transform="translate(${n(width)} 0) scale(-1 1)">${tail.replace(/<text\b[\s\S]*?<\/text>/g, unmirrorTextElement)}</g>`,
    );
  }
  return parts.join("");
}

/** Wrap card body in a themed SVG root with background glow and optional CSS animation. */
export function frame(o: RenderOptions, options: FrameOptions): string {
  const { width, height, label, body, defs = "" } = options;
  const theme = o.theme;
  const radius = Math.max(0, Math.min(o.radius, Math.floor(Math.min(width, height) / 2)));
  const stroke = o.hideBorder ? "none" : theme.border;
  const glowOpacity = theme.dark ? 0.14 : 0.08;
  const safeLabel = escapeXml(label);
  const content = isRtlLocale(o.locale)
    ? mirrorBodyForRtl(body, width)
    : body.replace(KEEP_MARKER, "$1");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}" height="${n(height)}" viewBox="0 0 ${n(width)} ${n(height)}" role="img" aria-label="${safeLabel}" fill="none">
<defs>
<radialGradient id="rpGlow" cx="10%" cy="0%" r="95%"><stop offset="0%" stop-color="${escapeXml(theme.title)}" stop-opacity="${glowOpacity}"/><stop offset="55%" stop-color="${escapeXml(theme.title)}" stop-opacity="0"/></radialGradient>
<linearGradient id="rpBrand" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${escapeXml(theme.gradient[0])}"/><stop offset="100%" stop-color="${escapeXml(theme.gradient[1])}"/></linearGradient>
${defs}
</defs>
${animationStyle(o)}
<rect x="0.5" y="0.5" width="${n(width - 1)}" height="${n(height - 1)}" rx="${n(radius)}" fill="${escapeXml(theme.background)}" stroke="${escapeXml(stroke)}" stroke-width="${o.hideBorder ? 0 : 1}"/>
<rect x="0.5" y="0.5" width="${n(width - 1)}" height="${n(height - 1)}" rx="${n(radius)}" fill="url(#rpGlow)"/>
${content}
</svg>`;
}

export interface HeaderOptions {
  title: string;
  subtitle?: string;
  width: number;
  rightLabel?: string;
  rightFill?: string;
  rightText?: string;
  pad?: number;
  top?: number;
  monoTitle?: boolean;
}

/** Standard card header with brand mark, title, subtitle and optional right pill. */
export function header(o: RenderOptions, options: HeaderOptions): string {
  const { title, subtitle, width, rightLabel, rightFill, rightText, pad = 24, top = 20 } = options;
  const iconOffset = o.icons ? 36 : 0;
  let rightWidth = 0;
  let rightSvg = "";
  if (rightLabel) {
    const label = fitText(rightLabel, Math.min(150, width * 0.36), 9.5);
    const pillW = Math.min(160, label.length * 5.9 + 20);
    rightWidth = pillW + 10;
    const x = width - pad - pillW;
    rightSvg = `<g class="rp-fade"><rect x="${n(x)}" y="${n(top)}" width="${n(pillW)}" height="22" rx="11" fill="${escapeXml(rightFill ?? withAlpha(o.theme.title, 0.12))}" stroke="${escapeXml(withAlpha(o.theme.title, 0.25))}" stroke-width="1"/>${text(x + pillW / 2, top + 14.5, label, { size: 9.5, weight: 600, fill: rightText ?? o.theme.title, anchor: "middle" })}</g>`;
  }
  const titleX = pad + iconOffset;
  const maxTitleWidth = Math.max(80, width - pad - titleX - rightWidth - 8);
  const titleText = fitText(title, maxTitleWidth, 14.5);
  const subtitleX = titleX;
  const subtitleWidth = Math.max(80, width - pad - subtitleX - (subtitle ? 4 : 0));
  const subtitleText = subtitle ? fitText(subtitle, subtitleWidth, 10.5) : "";
  const mark = o.icons ? brandMark(pad, top, 26, o.theme) : "";
  return `<g class="rp-fade">${mark}${text(titleX, top + 13.5, titleText, { size: 14.5, weight: 700, fill: o.theme.title })}${subtitleText ? text(subtitleX, top + 30, subtitleText, { size: 10.5, fill: mutedOf(o.theme) }) : ""}${rightSvg}</g>`;
}

export interface FooterOptions {
  width: number;
  height: number;
  left?: string;
  pad?: number;
  right?: string;
}

export function footer(o: RenderOptions, options: FooterOptions): string {
  const { width, height, left, pad = 24, right = "Powered by RepoPulse" } = options;
  const baseline = height - 11;
  const rightText = fitText(right, width * 0.4, 9.5);
  const leftMax = width - pad * 2 - rightText.length * 5.6 - 16;
  const leftText = left ? fitText(left, Math.max(40, leftMax), 9.5) : "";
  return `<g class="rp-fade rp-d3">${leftText ? text(pad, baseline, leftText, { size: 9.5, fill: mutedOf(o.theme) }) : ""}${text(width - pad, baseline, rightText, { size: 9.5, fill: faintOf(o.theme), anchor: "end" })}</g>`;
}

export function pill(
  x: number,
  y: number,
  label: string,
  options: {
    fill: string;
    textColor: string;
    stroke?: string;
    size?: number;
    icon?: IconName;
    height?: number;
  },
): { svg: string; width: number } {
  const size = options.size ?? 9.5;
  const height = options.height ?? 20;
  const iconW = options.icon ? 14 : 0;
  const textW = label.length * size * 0.6;
  const width = textW + 16 + iconW;
  const iconMarkup = options.icon
    ? iconSvg(options.icon, x + 7, y + (height - 11) / 2, 11, options.textColor, 2.2)
    : "";
  const svg = `<g>${options.icon ? "" : ""}<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}" rx="${n(Math.min(10, height / 2))}" fill="${escapeXml(options.fill)}" stroke="${escapeXml(options.stroke ?? "none")}" stroke-width="1"/>${iconMarkup}${text(x + 8 + iconW, y + height / 2 + size * 0.35, label, { size, weight: 600, fill: options.textColor })}</g>`;
  return { svg, width };
}

export interface Tile {
  label: string;
  value: string;
  sub?: string;
  icon?: IconName;
  accent?: string;
}

/** Responsive metric tile grid used across stat, traffic, weekly and summary cards. */
export function tileGrid(
  o: RenderOptions,
  tiles: Tile[],
  options: { x: number; y: number; width: number; cols: number; tileH?: number; gap?: number },
): { svg: string; height: number } {
  const { x, y, width, cols, tileH = 74, gap = 10 } = options;
  if (tiles.length === 0) return { svg: "", height: 0 };
  const theme = o.theme;
  const rows = Math.ceil(tiles.length / cols);
  let svg = "";
  tiles.forEach((tile, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    // Stretch a short final row of two or more tiles to fill the width; a
    // lone final tile keeps the regular tile width instead of becoming huge.
    const tilesInRow = Math.min(cols, tiles.length - row * cols);
    const tileW =
      tilesInRow > 1
        ? (width - gap * (tilesInRow - 1)) / tilesInRow
        : (width - gap * (cols - 1)) / cols;
    const tx = x + col * (tileW + gap);
    const ty = y + row * (tileH + gap);
    const accent = tile.accent ?? theme.title;
    const iconOffset = o.icons && tile.icon ? 22 : 0;
    svg += `<g class="rp-fade ${index % cols === 1 ? "rp-d1" : index % cols >= 2 ? "rp-d2" : ""}">`;
    svg += `<rect x="${n(tx)}" y="${n(ty)}" width="${n(tileW)}" height="${n(tileH)}" rx="${n(Math.min(10, o.radius || 10))}" fill="${panelOf(theme)}" stroke="${panelBorderOf(theme)}" stroke-width="1"/>`;
    if (o.icons && tile.icon) {
      svg += `<rect x="${n(tx + 11)}" y="${n(ty + 11)}" width="18" height="18" rx="5" fill="${withAlpha(accent, 0.14)}"/>`;
      svg += iconSvg(tile.icon, tx + 14, ty + 14, 12, accent, 2.2);
    }
    svg += text(tx + 12 + iconOffset, ty + 23, fitText(tile.label, tileW - 24 - iconOffset, 9.5), {
      size: 9.5,
      fill: mutedOf(theme),
      weight: 500,
    });
    const valueSize = tile.value.length > 7 ? 18 : 22;
    svg += text(tx + 12, ty + (tile.sub ? 48 : 52), fitText(tile.value, tileW - 24, valueSize), {
      size: valueSize,
      weight: 700,
      fill: theme.text,
    });
    if (tile.sub) {
      svg += text(tx + 12, ty + 63, fitText(tile.sub, tileW - 24, 9), {
        size: 9,
        fill: faintOf(theme),
      });
    }
    svg += "</g>";
  });
  return { svg, height: rows * tileH + (rows - 1) * gap };
}

export function progressBar(
  x: number,
  y: number,
  width: number,
  height: number,
  percent: number,
  fill: string,
  track: string,
): string {
  const clamped = Math.max(0, Math.min(100, percent));
  const barW = (width * clamped) / 100;
  const rx = Math.min(height / 2, 4);
  return `<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}" rx="${n(rx)}" fill="${escapeXml(track)}"/><rect x="${n(x)}" y="${n(y)}" width="${n(Math.max(barW, clamped > 0 ? Math.min(height, barW || 0) : 0))}" height="${n(height)}" rx="${n(rx)}" fill="${escapeXml(fill)}"/>`;
}

export function emptyState(
  o: RenderOptions,
  options: {
    width: number;
    height: number;
    title: string;
    message: string;
    icon?: IconName;
    accent?: string;
  },
): string {
  const theme = o.theme;
  const W = options.width;
  const H = options.height;
  const icon = options.icon ?? "pulse";
  const accent = options.accent ?? theme.title;
  const maxChars = Math.max(24, Math.floor((W - 120) / (10.5 * 0.56)));
  const words = options.message.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length > maxChars) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = `${current} ${word}`.trim();
    }
  }
  if (current) lines.push(current);
  const shown = lines.slice(0, 4);
  const cx = W / 2;
  let body = `<g class="rp-fade">`;
  body += `<circle cx="${n(cx)}" cy="64" r="22" fill="${withAlpha(accent, 0.12)}" stroke="${withAlpha(accent, 0.28)}" stroke-width="1"/>`;
  body += iconSvg(icon, cx - 10, 54, 20, accent, 2);
  body += text(cx, 110, fitText(options.title, W - 48, 14), {
    size: 14,
    weight: 700,
    fill: theme.text,
    anchor: "middle",
  });
  shown.forEach((line, index) => {
    body += text(cx, 132 + index * 16, line, {
      size: 10.5,
      fill: mutedOf(theme),
      anchor: "middle",
    });
  });
  body += `</g>`;
  return frame(o, {
    width: W,
    height: H,
    label: options.title,
    body: `${body}${footer(o, { width: W, height: H })}`,
  });
}

export function headerHeight(): number {
  return 62;
}
