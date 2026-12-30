import { describe, expect, it } from "vitest";
import {
  isValidRepoName,
  isValidUsername,
  parseCardParams,
  SHOW_METRICS,
  toSearchParams,
} from "@/lib/params";

function parse(query: Record<string, string>, options = {}) {
  return parseCardParams(query, { requireUsername: true, ...options });
}

describe("card query validation", () => {
  it("fills safe defaults for a minimal valid request", () => {
    const result = parse({ username: "octocat" });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.params).toMatchObject({
      username: "octocat",
      theme: "github-dark",
      layout: "default",
      period: 30,
      hide_border: false,
      border_radius: 12,
      locale: "en",
      animation: false,
      icon: true,
      rank: true,
      format: "compact",
      chart: "line",
      limit: 5,
      style: "flat",
      mode: "auto",
    });
    expect(result.params.bg_color).toBeUndefined();
    expect(result.params.width).toBeUndefined();
  });

  it("requires a username when requested", () => {
    const missing = parse({});
    expect(missing.success).toBe(false);
    if (!missing.success) expect(missing.field).toBe("username");
    const missingExplicit = parseCardParams({ theme: "dark" }, { requireUsername: true });
    expect(missingExplicit.success).toBe(false);
  });

  it("validates GitHub usernames without allowing path or markup injection", () => {
    expect(isValidUsername("octocat")).toBe(true);
    expect(isValidUsername("chmuhammadasim")).toBe(true);
    expect(isValidUsername("my-org-1")).toBe(true);
    expect(isValidUsername("a")).toBe(true);
    expect(isValidUsername("-octocat")).toBe(false);
    expect(isValidUsername("octocat-")).toBe(false);
    expect(isValidUsername("octo--cat")).toBe(false);
    expect(isValidUsername("octo/cat")).toBe(false);
    expect(isValidUsername("../etc")).toBe(false);
    expect(isValidUsername("<script>")).toBe(false);
    expect(isValidUsername("a".repeat(40))).toBe(false);
    for (const bad of ["../octocat", "octo cat", "octocat?x=1", "octocat#frag", "<img src=x>"]) {
      expect(parse({ username: bad }).success).toBe(false);
    }
  });

  it("validates repository names", () => {
    expect(isValidRepoName("Hello-World")).toBe(true);
    expect(isValidRepoName("repo.js")).toBe(true);
    expect(isValidRepoName("_private")).toBe(true);
    expect(isValidRepoName(".")).toBe(false);
    expect(isValidRepoName("..")).toBe(false);
    expect(isValidRepoName("a/b")).toBe(false);
    expect(isValidRepoName("repo name")).toBe(false);
    expect(isValidRepoName("x".repeat(101))).toBe(false);
    expect(parse({ username: "octocat", repo: "../secret" }).success).toBe(false);
  });

  it("accepts theme aliases and rejects unknown themes", () => {
    const dark = parse({ username: "octocat", theme: "dark" });
    expect(dark.success && dark.params.theme).toBe("github-dark");
    const light = parse({ username: "octocat", theme: "LIGHT" });
    expect(light.success && light.params.theme).toBe("github-light");
    const tofu = parse({ username: "octocat", theme: "tokyo-night" });
    expect(tofu.success && tofu.params.theme).toBe("tokyo-night");
    expect(parse({ username: "octocat", theme: "unknown" }).success).toBe(false);
    expect(parse({ username: "octocat", theme: "<script>" }).success).toBe(false);
  });

  it("accepts only strict six-digit hex colors", () => {
    const ok = parse({
      username: "octocat",
      bg_color: "0D1117",
      title_color: "#58a6ff",
      text_color: "ffffff",
      border_color: "#30363d",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.params.bg_color).toBe("#0d1117");
      expect(ok.params.title_color).toBe("#58a6ff");
    }
    for (const bad of [
      "red",
      "#fff",
      "12345",
      "1234567",
      "url(x)",
      "000000;stroke:red",
      "zzzzzz",
    ]) {
      expect(parse({ username: "octocat", bg_color: bad }).success).toBe(false);
    }
  });

  it("parses booleans and rejects ambiguous values", () => {
    for (const truthy of ["true", "TRUE", "1", "yes", "on"]) {
      const result = parse({ username: "octocat", hide_border: truthy });
      expect(result.success && result.params.hide_border).toBe(true);
    }
    for (const falsy of ["false", "0", "no", "off"]) {
      const result = parse({ username: "octocat", animation: falsy });
      expect(result.success && result.params.animation).toBe(false);
    }
    expect(parse({ username: "octocat", hide_border: "maybe" }).success).toBe(false);
  });

  it("validates period, chart, locale, format, style, mode and badge type", () => {
    for (const period of ["7", "14", "30", "90", "180", "365"]) {
      const result = parse({ username: "octocat", period });
      expect(result.success && result.params.period).toBe(Number(period));
    }
    for (const bad of ["1", "10", "31", "366", "abc", "30.5", "-7"]) {
      expect(parse({ username: "octocat", period: bad }).success).toBe(false);
    }
    expect(parse({ username: "octocat", chart: "bar" }).success).toBe(true);
    expect(parse({ username: "octocat", chart: "pie" }).success).toBe(false);
    expect(parse({ username: "octocat", locale: "ja" }).success).toBe(true);
    expect(parse({ username: "octocat", locale: "xx" }).success).toBe(false);
    expect(parse({ username: "octocat", format: "full" }).success).toBe(true);
    expect(parse({ username: "octocat", format: "scientific" }).success).toBe(false);
    expect(parse({ username: "octocat", style: "flat-square" }).success).toBe(true);
    expect(parse({ username: "octocat", type: "unique-visitors" }).success).toBe(false);
    expect(parse({ username: "octocat", type: "visitors" }).success).toBe(true);
    expect(parse({ username: "octocat", mode: "calendar" }).success).toBe(true);
    expect(parse({ username: "octocat", mode: "grid" }).success).toBe(false);
  });

  it("parses show and hide lists, deduplicating and rejecting unknown metrics", () => {
    const result = parse({ username: "octocat", show: "views,clones,views", hide: "forks" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.params.show).toEqual(["views", "clones"]);
      expect(result.params.hide).toEqual(["forks"]);
    }
    expect(SHOW_METRICS).toContain("visitors");
    expect(parse({ username: "octocat", show: "views,secrets" }).success).toBe(false);
    expect(parse({ username: "octocat", hide: "<script>" }).success).toBe(false);
  });

  it("validates and deduplicates compare repositories", () => {
    const ok = parse({ username: "octocat", repos: "a, b, a" });
    expect(ok.success && ok.params.repos).toEqual(["a", "b"]);
    expect(parse({ username: "octocat", repos: "a,b,c,d,e,f,g" }).success).toBe(false);
    expect(parse({ username: "octocat", repos: "a,../b" }).success).toBe(false);
  });

  it("clamps width, height, radius and limit parameters", () => {
    const ok = parse({
      username: "octocat",
      width: "680",
      height: "420",
      border_radius: "0",
      limit: "10",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.params.width).toBe(680);
      expect(ok.params.height).toBe(420);
      expect(ok.params.border_radius).toBe(0);
      expect(ok.params.limit).toBe(10);
    }
    const badCases: Array<Record<string, string>> = [
      { width: "100" },
      { width: "2000" },
      { height: "50" },
      { border_radius: "99" },
      { limit: "11" },
    ];
    for (const bad of badCases) {
      expect(parse({ username: "octocat", ...bad }).success).toBe(false);
    }
  });

  it("sanitizes titles and labels and enforces length limits", () => {
    const result = parse({
      username: "octocat",
      title: "  My\u0000 <b>Card</b>\n ",
      label: "  views  ",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.params.title).toBe("My <b>Card</b>");
      expect(result.params.label).toBe("views");
    }
    expect(parse({ username: "octocat", title: "x".repeat(81) }).success).toBe(false);
    expect(parse({ username: "octocat", label: "x".repeat(25) }).success).toBe(false);
    const blank = parse({ username: "octocat", title: "   " });
    expect(blank.success && blank.params.title).toBeUndefined();
  });

  it("normalizes URLSearchParams and object inputs", () => {
    const fromObject = toSearchParams({ username: "octocat", show: ["views", "stars"] });
    expect(fromObject.get("show")).toBe("views,stars");
    const parsed = parseCardParams(new URLSearchParams("username=octocat&period=90"));
    expect(parsed.success && parsed.params.period).toBe(90);
    // Unknown query parameters are ignored rather than injected.
    const extra = parse({ username: "octocat", not_a_param: "<script>", width_extra: "1" });
    expect(extra.success).toBe(true);
  });
});
