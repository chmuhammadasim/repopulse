import { describe, expect, it } from "vitest";
import {
  compactNumber,
  daysBetween,
  formatDateTime,
  formatLongDate,
  formatMonthYear,
  formatNumber,
  formatPercent,
  formatShortDate,
  initials,
  isoDate,
  localeTag,
  truncateText,
} from "@/lib/format";
import { normalizeLocale, t } from "@/lib/i18n";
import { validateEnv } from "@/lib/env";

describe("formatting", () => {
  it("formats compact numbers without rounding up to 1000k", () => {
    expect(compactNumber(0)).toBe("0");
    expect(compactNumber(999)).toBe("999");
    expect(compactNumber(1000)).toBe("1k");
    expect(compactNumber(12450)).toBe("12.4k");
    expect(compactNumber(999_999)).toBe("999k");
    expect(compactNumber(1_200_000)).toBe("1.2M");
    expect(compactNumber(1_000_000_000)).toBe("1B");
    expect(compactNumber(-1500)).toBe("-1.5k");
    expect(compactNumber(Number.NaN)).toBe("0");
  });

  it("formats full and localized numbers", () => {
    expect(formatNumber(12450, "en", false)).toBe("12,450");
    expect(formatNumber(12450, "en", true)).toBe("12.4k");
    expect(formatNumber(12450, "de", false)).toBe("12.450");
    expect(formatNumber(12450, "not-a-locale", false)).toBe("12,450");
    expect(formatNumber(12.6, "en", false)).toBe("13");
  });

  it("formats percentages with explicit signs", () => {
    expect(formatPercent(18.6, "en")).toBe("+18.6%");
    expect(formatPercent(-12.34, "en")).toBe("-12.3%");
    expect(formatPercent(0, "en")).toBe("0%");
    expect(formatPercent(Number.POSITIVE_INFINITY, "en")).toBe("—");
  });

  it("formats dates in UTC deterministically", () => {
    expect(isoDate("2026-12-30T23:59:59Z")).toBe("2026-12-30");
    expect(formatShortDate("2026-12-30", "en")).toBe("Dec 30");
    expect(formatLongDate("2026-12-30", "en")).toBe("Dec 30, 2026");
    expect(formatMonthYear("2026-12-30", "en")).toBe("Dec 2026");
    expect(formatDateTime("2026-12-30T10:05:00Z", "en")).toContain("UTC");
    expect(formatShortDate("not-a-date", "en")).toBe("");
    expect(localeTag("ja")).toBe("ja-JP");
    expect(localeTag("unknown")).toBe("en-US");
  });

  it("computes day differences", () => {
    expect(daysBetween(new Date("2026-01-01T00:00:00Z"), new Date("2026-01-31T00:00:00Z"))).toBe(
      30,
    );
    expect(daysBetween(new Date("2026-02-01T00:00:00Z"), new Date("2026-01-01T00:00:00Z"))).toBe(0);
  });

  it("truncates text with an ellipsis and builds initials", () => {
    expect(truncateText("hello   world", 20)).toBe("hello world");
    expect(truncateText("hello world", 8)).toBe("hello w…");
    expect(truncateText("abc", 1)).toBe("…");
    expect(initials("Sindre Sorhus")).toBe("SS");
    expect(initials("octocat")).toBe("OC");
    expect(initials("")).toBe("GH");
    expect(initials("Mary-Jane Watson")).toBe("MW");
  });
});

describe("localization", () => {
  it("normalizes locales and falls back to English", () => {
    expect(normalizeLocale("de-DE")).toBe("de");
    expect(normalizeLocale("JA")).toBe("ja");
    expect(normalizeLocale("xx")).toBe("en");
    expect(normalizeLocale(undefined)).toBe("en");
  });

  it("translates core labels and interpolates variables", () => {
    expect(t("de", "views")).toBe("Aufrufe");
    expect(t("ja", "weeklyRecap")).toBe("週間レポート");
    expect(t("es", "lastDays", { n: 30 })).toBe("Últimos 30 días");
    expect(t("en", "lastDays", { n: 7 })).toBe("Last 7 days");
    expect(t("fr", "lifetimeSince", { date: "1 Dec 2026" })).toBe("Historique depuis 1 Dec 2026");
    // A missing translation in a non-English locale falls back to English.
    expect(t("es", "heatmapTitle")).toBe("Mapa de calor del repositorio");
    expect(t("zh", "dailyUniquesNote")).toContain("跨天去重");
  });
});

describe("environment validation", () => {
  it("accepts empty optional variables and reports malformed ones", () => {
    const empty = validateEnv({ DATABASE_URL: "", AUTH_SECRET: "" });
    expect(empty.success).toBe(true);
    const valid = validateEnv({
      DATABASE_URL: "postgresql://user:pass@localhost:5432/repopulse",
      AUTH_SECRET: "a".repeat(32),
    });
    expect(valid.success).toBe(true);
    const badUrl = validateEnv({ DATABASE_URL: "mysql://localhost/db" });
    expect(badUrl.success).toBe(false);
    const shortSecret = validateEnv({ AUTH_SECRET: "too-short" });
    expect(shortSecret.success).toBe(false);
  });
});
