export const LOCALES = [
  "en",
  "es",
  "fr",
  "de",
  "pt",
  "hi",
  "ja",
  "zh",
  "ar",
  "ru",
  "ko",
  "tr",
] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  es: "Español",
  fr: "Français",
  de: "Deutsch",
  pt: "Português",
  hi: "हिन्दी",
  ja: "日本語",
  zh: "简体中文",
  ar: "العربية",
  ru: "Русский",
  ko: "한국어",
  tr: "Türkçe",
};

export const LOCALE_TAGS: Record<Locale, string> = {
  en: "en-US",
  es: "es-ES",
  fr: "fr-FR",
  de: "de-DE",
  pt: "pt-BR",
  hi: "hi-IN",
  ja: "ja-JP",
  zh: "zh-CN",
  ar: "ar-EG",
  ru: "ru-RU",
  ko: "ko-KR",
  tr: "tr-TR",
};

export const RTL_LOCALES = ["ar", "he", "fa", "ur"] as const;

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/** Whether a normalized or raw locale tag should render right-to-left. */
export function isRtlLocale(locale: string | undefined | null): boolean {
  if (!locale) return false;
  const base = locale.trim().toLowerCase().split("-")[0] ?? "";
  return (RTL_LOCALES as readonly string[]).includes(base);
}

export function localeDirection(locale: string | undefined | null): "ltr" | "rtl" {
  return isRtlLocale(locale) ? "rtl" : "ltr";
}

export function localeTag(locale: string): string {
  return isLocale(locale) ? LOCALE_TAGS[locale] : LOCALE_TAGS.en;
}

/** Compact formatting tuned for SVG metrics: 1234 -> 1.2k, 1200000 -> 1.2M. */
export function compactNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(Math.round(value));
  if (abs < 1000) return `${sign}${abs}`;
  if (abs < 1_000_000) return `${sign}${trimDecimal(abs / 1000)}k`;
  if (abs < 1_000_000_000) return `${sign}${trimDecimal(abs / 1_000_000)}M`;
  return `${sign}${trimDecimal(abs / 1_000_000_000)}B`;
}

function trimDecimal(value: number): string {
  // Truncate rather than round up at .95 boundaries, avoiding "1000k".
  const floored = Math.floor(value * 10) / 10;
  return floored >= 100 ? String(Math.floor(floored)) : floored.toFixed(1).replace(/\.0$/, "");
}

export function formatNumber(value: number, locale: string = "en", compact = true): string {
  const safe = Number.isFinite(value) ? value : 0;
  if (compact) {
    const tag = localeTag(locale);
    if (tag === "en-US") return compactNumber(safe);
    try {
      return new Intl.NumberFormat(tag, {
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(safe);
    } catch {
      return compactNumber(safe);
    }
  }
  try {
    return new Intl.NumberFormat(localeTag(locale), { maximumFractionDigits: 0 }).format(safe);
  } catch {
    return Math.round(safe).toLocaleString("en-US");
  }
}

export function formatPercent(value: number, locale: string = "en"): string {
  if (!Number.isFinite(value)) return "—";
  const rounded = Math.round(value * 10) / 10;
  const formatted = new Intl.NumberFormat(localeTag(locale), {
    maximumFractionDigits: 1,
    minimumFractionDigits: 0,
  }).format(Math.abs(rounded));
  const sign = rounded > 0 ? "+" : rounded < 0 ? "-" : "";
  return `${sign}${formatted}%`;
}

export function isoDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toISOString().slice(0, 10);
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function daysBetween(earlier: Date, later: Date): number {
  return Math.max(0, Math.floor((later.getTime() - earlier.getTime()) / 86_400_000));
}

export function formatShortDate(date: Date | string, locale: string = "en"): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(localeTag(locale), {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(d);
  } catch {
    return d.toISOString().slice(5, 10);
  }
}

export function formatLongDate(date: Date | string, locale: string = "en"): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(localeTag(locale), {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function formatMonthYear(date: Date | string, locale: string = "en"): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(localeTag(locale), {
      year: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 7);
  }
}

export function formatDateTime(date: Date | string, locale: string = "en"): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  try {
    const text = new Intl.DateTimeFormat(localeTag(locale), {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "UTC",
    }).format(d);
    return `${text} UTC`;
  } catch {
    return `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
  }
}

export function truncateText(value: string, maxChars: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;
  if (maxChars <= 1) return "…";
  return `${clean.slice(0, maxChars - 1).trimEnd()}…`;
}

export function initials(name: string): string {
  const parts = name
    .replace(/[^a-zA-Z0-9 -]/g, "")
    .split(/[\s-]+/)
    .filter(Boolean);
  if (parts.length === 0) return "GH";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  const first = parts[0]![0] ?? "";
  const last = parts[parts.length - 1]![0] ?? "";
  return `${first}${last}`.toUpperCase();
}
