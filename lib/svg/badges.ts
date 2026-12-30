import { escapeXml, fitText, iconSvg, n, type RenderOptions } from "@/lib/svg/core";
import { mixHex, withAlpha } from "@/lib/themes";

export type BadgeTone = "brand" | "positive" | "negative" | "muted" | "neutral";

export interface BadgeSpec {
  label: string;
  value: string;
  tone?: BadgeTone;
  ariaLabel?: string;
}

const FONT = "'Inter', 'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif";

function approxWidth(text: string, size: number): number {
  return text.length * size * 0.61;
}

/** Renders a compact SVG badge compatible with GitHub README image embedding. */
export function renderBadge(spec: BadgeSpec, o: RenderOptions): string {
  const theme = o.theme;
  const tone = spec.tone ?? "brand";
  const height = 28;
  const fontSize = 11;
  const iconW = o.icons ? 15 : 0;
  const labelText = spec.label;
  const valueText = spec.value;
  const padX = 11;
  const labelW = Math.ceil(approxWidth(labelText, fontSize) + padX * 2 + iconW);
  const valueW = Math.ceil(approxWidth(valueText, fontSize) + padX * 2);
  // Badges are always intrinsically sized; card width/height params do not apply.
  const W = labelW + valueW;
  const radius = o.style === "flat-square" ? 0 : Math.min(7, Math.floor(height / 2));

  const rightColor =
    tone === "positive"
      ? theme.positive
      : tone === "negative"
        ? theme.negative
        : tone === "muted"
          ? mixHex(theme.background, theme.text, 0.2)
          : tone === "neutral"
            ? mixHex(theme.background, theme.text, 0.14)
            : theme.title;
  const rightTextColor = tone === "muted" || tone === "neutral" ? theme.text : theme.background;
  const leftTextColor = theme.text;
  const leftFill = mixHex(theme.background, theme.text, 0.1);
  const stroke = o.hideBorder ? "none" : theme.border;
  const clipId = "rpBadgeClip";
  const shownLabel = fitText(labelText, labelW - padX * 2 - iconW, fontSize);
  const shownValue = fitText(valueText, valueW - padX * 2, fontSize);
  const aria = escapeXml(spec.ariaLabel ?? `${labelText}: ${valueText}`);

  const style = o.animate
    ? `<style>.rp-badge-fade{animation:rpBadgeFade .45s ease-out both}@keyframes rpBadgeFade{from{opacity:0}to{opacity:1}}@media (prefers-reduced-motion: reduce){.rp-badge-fade{animation:none}}</style>`
    : "";

  let content = "";
  content += `<rect x="0.5" y="0.5" width="${n(W - 1)}" height="${height - 1}" rx="${radius}" fill="${leftFill}"/>`;
  content += `<path d="M${n(labelW)},0 H${n(W - radius)} Q${n(W)},0 ${n(W)},${radius} V${height - radius} Q${n(W)},${height} ${n(W - radius)},${height} H${n(labelW)} Z" fill="${escapeXml(rightColor)}"/>`;
  // Subtle top highlight for the classic "flat" badge sheen.
  content += `<path d="M${n(labelW)},0.5 H${n(W - radius)} Q${n(W - 0.5)},0.5 ${n(W - 0.5)},${radius} V${n(height / 2)} H${n(labelW)} Z" fill="#ffffff" opacity="${o.style === "flat" ? "0.1" : "0"}"/>`;
  if (o.icons) {
    content += iconSvg("pulse", padX - 2, (height - 12) / 2, 12, theme.title, 2.5);
  }
  content += `<text x="${n(padX + iconW)}" y="${n(height / 2 + 4)}" font-family="${FONT}" font-size="${fontSize}" font-weight="600" fill="${escapeXml(leftTextColor)}" letter-spacing="0.2">${escapeXml(shownLabel)}</text>`;
  content += `<text x="${n(labelW + valueW / 2)}" y="${n(height / 2 + 4)}" font-family="${FONT}" font-size="${fontSize}" font-weight="700" fill="${escapeXml(rightTextColor)}" text-anchor="middle" letter-spacing="0.2">${escapeXml(shownValue)}</text>`;
  content += `<rect x="0.5" y="0.5" width="${n(W - 1)}" height="${height - 1}" rx="${radius}" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${o.hideBorder ? 0 : 1}"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(Math.round(W))}" height="${height}" viewBox="0 0 ${n(Math.round(W))} ${height}" role="img" aria-label="${aria}" fill="none">
<title>${aria}</title>
${style}
<defs><clipPath id="${clipId}"><rect x="0.5" y="0.5" width="${n(W - 1)}" height="${height - 1}" rx="${radius}"/></clipPath></defs>
<g class="${o.animate ? "rp-badge-fade" : ""}" clip-path="url(#${clipId})">${content}</g>
</svg>`;
}

/** A badge that clearly communicates an unavailable metric. */
export function renderUnavailableBadge(
  label: string,
  o: RenderOptions,
  value = "not connected",
): string {
  return renderBadge({ label, value, tone: "muted", ariaLabel: `${label}: not connected` }, o);
}

export function badgeAccentDot(o: RenderOptions): string {
  return withAlpha(o.theme.title, 0.2);
}
