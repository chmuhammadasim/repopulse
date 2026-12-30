import { describe, expect, it } from "vitest";
import {
  hexToRgb,
  mixHex,
  normalizeHex,
  resolveTheme,
  resolveThemeId,
  THEME_ALIASES,
  THEME_IDS,
  THEME_MAP,
  THEMES,
  withAlpha,
} from "@/lib/themes";

const HEX = /^#[0-9a-f]{6}$/;

describe("theme registry", () => {
  it("ships the 15 documented themes with unique ids", () => {
    expect(THEMES).toHaveLength(15);
    expect(new Set(THEME_IDS).size).toBe(15);
    expect(THEME_IDS).toEqual(
      expect.arrayContaining([
        "github-dark",
        "github-light",
        "dracula",
        "cyberpunk",
        "nord",
        "monokai",
        "solarized",
        "tokyo-night",
        "catppuccin",
        "rose-pine",
        "midnight",
        "matrix",
        "neon",
        "minimal",
        "high-contrast",
      ]),
    );
  });

  it.each(THEMES.map((theme) => [theme.id, theme]))(
    "theme %s has complete valid hex tokens",
    (_id, theme) => {
      for (const key of [
        "background",
        "border",
        "title",
        "text",
        "muted",
        "accent",
        "accent2",
        "accent3",
        "positive",
        "negative",
      ] as const) {
        expect(theme[key]).toMatch(HEX);
      }
      expect(theme.gradient).toHaveLength(2);
      theme.gradient.forEach((color) => expect(color).toMatch(HEX));
      expect(typeof theme.dark).toBe("boolean");
      expect(theme.name.length).toBeGreaterThan(2);
    },
  );

  it("resolves aliases and rejects unknown ids", () => {
    expect(resolveThemeId("dark")).toBe("github-dark");
    expect(resolveThemeId("light")).toBe("github-light");
    expect(resolveThemeId("TOKYONIGHT")).toBe("tokyo-night");
    expect(resolveThemeId(undefined)).toBe("github-dark");
    expect(resolveThemeId("not-a-theme")).toBeNull();
    for (const target of Object.values(THEME_ALIASES)) {
      expect(THEME_MAP[target]).toBeDefined();
    }
  });

  it("normalizes only strict six-digit hex colors", () => {
    expect(normalizeHex("0d1117")).toBe("#0d1117");
    expect(normalizeHex("#ABCDEF")).toBe("#abcdef");
    expect(normalizeHex(" #58a6ff ")).toBe("#58a6ff");
    expect(normalizeHex("#fff")).toBeNull();
    expect(normalizeHex("red")).toBeNull();
    expect(normalizeHex("url(javascript:alert(1))")).toBeNull();
    expect(normalizeHex("0d1117; fill=red")).toBeNull();
    expect(normalizeHex('"><script>')).toBeNull();
  });

  it("applies custom color overrides without mutating the base theme", () => {
    const base = resolveTheme("github-dark");
    const custom = resolveTheme("github-dark", {
      background: "#000000",
      title: "#ff00aa",
      text: "#eeeeee",
      border: "#222222",
    });
    expect(custom.background).toBe("#000000");
    expect(custom.title).toBe("#ff00aa");
    expect(custom.text).toBe("#eeeeee");
    expect(custom.border).toBe("#222222");
    expect(custom.accent).toBe(base.accent);
    expect(THEME_MAP["github-dark"]!.background).toBe(base.background);
  });

  it("falls back to GitHub Dark for unknown theme ids", () => {
    expect(resolveTheme("made-up-theme").id).toBe("github-dark");
  });

  it("blends colors predictably", () => {
    expect(mixHex("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mixHex("#000000", "#ffffff", 1)).toBe("#ffffff");
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(hexToRgb("#ff8000")).toEqual([255, 128, 0]);
    expect(withAlpha("#ff8000", 0.5)).toBe("rgba(255,128,0,0.5)");
    expect(withAlpha("not-a-color", 2)).toContain("rgba(");
  });
});
