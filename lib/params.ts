import { z } from "zod";
import { LOCALES } from "@/lib/format";
import { normalizeHex, resolveThemeId, THEME_IDS } from "@/lib/themes";

export const USERNAME_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
export const REPO_REGEX = /^[A-Za-z0-9._-]{1,100}$/;

export const PERIOD_VALUES = [7, 14, 30, 90, 180, 365] as const;
export const LAYOUTS = ["default", "compact", "detailed", "minimal"] as const;
export const SHOW_METRICS = [
  "views",
  "visitors",
  "clones",
  "stars",
  "forks",
  "followers",
  "repos",
] as const;
export const BADGE_TYPES = [
  "views",
  "visitors",
  "unique-views",
  "clones",
  "unique-clones",
  "growth",
  "milestone",
  "stars",
  "forks",
  "followers",
  "repos",
] as const;
export const BADGE_STYLES = ["flat", "flat-square"] as const;
export const METRICS = ["views", "clones", "stars", "forks"] as const;
export const CHART_TYPES = ["line", "bar"] as const;
export const HEATMAP_MODES = ["auto", "calendar", "repos"] as const;

export type Layout = (typeof LAYOUTS)[number];
export type ShowMetric = (typeof SHOW_METRICS)[number];
export type BadgeType = (typeof BADGE_TYPES)[number];
export type BadgeStyle = (typeof BADGE_STYLES)[number];
export type MetricKey = (typeof METRICS)[number];
export type ChartType = (typeof CHART_TYPES)[number];
export type HeatmapMode = (typeof HEATMAP_MODES)[number];

export function isValidUsername(value: string): boolean {
  return USERNAME_REGEX.test(value) && !value.includes("--");
}

export function isValidRepoName(value: string): boolean {
  return REPO_REGEX.test(value) && value !== "." && value !== "..";
}

function cleanText(value: string): string {
  // Remove control characters and collapse whitespace.
  return value
    .split("")
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code >= 0x20 && code !== 0x7f;
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

function rawText(input: URLSearchParams, key: string): string | undefined {
  const value = input.get(key);
  if (value === null) return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

const boolParam = (fallback: boolean) =>
  z.preprocess((value) => {
    if (value === undefined || value === "") return fallback;
    if (typeof value === "boolean") return value;
    const text = String(value).toLowerCase();
    if (["true", "1", "yes", "on"].includes(text)) return true;
    if (["false", "0", "no", "off"].includes(text)) return false;
    return value;
  }, z.boolean());

const intParam = (fallback: number, min: number, max: number) =>
  z.preprocess((value) => {
    if (value === undefined || value === "") return fallback;
    if (typeof value === "string") {
      if (!/^-?\d+$/.test(value.trim())) return Number.NaN;
      return Number(value);
    }
    return value;
  }, z.number().int().min(min).max(max));

const hexParam = z.preprocess(
  (value) => (value === undefined || value === "" ? undefined : value),
  z
    .string()
    .refine((value) => normalizeHex(value) !== null, "must be a 6-digit hex color")
    .transform((value) => normalizeHex(value) as string)
    .optional(),
);

const listParam = (allowed: readonly string[], name: string) =>
  z.preprocess(
    (value) => {
      if (value === undefined || value === "") return undefined;
      const raw = Array.isArray(value) ? value.join(",") : String(value);
      return raw
        .split(",")
        .map((part) => part.trim().toLowerCase())
        .filter(Boolean);
    },
    z
      .array(z.string())
      .refine(
        (items) => items.every((item) => allowed.includes(item)),
        `contains an unknown or unsupported ${name} value`,
      )
      .transform((items) => Array.from(new Set(items)))
      .optional(),
  );

const titleParam = z.preprocess(
  (value) => (value === undefined || value === "" ? undefined : value),
  z
    .string()
    .transform(cleanText)
    .refine((value) => value.length === 0 || value.length <= 80, "must be 80 characters or fewer")
    .transform((value) => (value.length === 0 ? undefined : value))
    .optional(),
);

const reposParam = z.preprocess(
  (value) => {
    if (value === undefined || value === "") return undefined;
    const raw = Array.isArray(value) ? value.join(",") : String(value);
    return raw
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
  },
  z
    .array(z.string())
    .refine((items) => items.length <= 6, "supports at most 6 repositories")
    .refine((items) => items.every(isValidRepoName), "contains an invalid repository name")
    .transform((items) => Array.from(new Set(items)))
    .optional(),
);

const selectParam = <T extends readonly [string, ...string[]]>(values: T, fallback: T[number]) =>
  z.preprocess(
    (value) =>
      value === undefined || value === "" ? fallback : String(value).trim().toLowerCase(),
    z.enum(values),
  );

export interface ParseOptions {
  defaultLayout?: Layout;
  requireUsername?: boolean;
}

export function createCardParamsSchema(options: ParseOptions = {}) {
  const defaultLayout = options.defaultLayout ?? "default";
  const username = z
    .string()
    .trim()
    .refine(isValidUsername, "must be a valid GitHub username")
    .optional();

  return z.object({
    username: options.requireUsername
      ? z
          .string({ error: "is required" })
          .trim()
          .refine(isValidUsername, "must be a valid GitHub username")
      : username,
    repo: z.string().trim().refine(isValidRepoName, "must be a valid repository name").optional(),
    repos: reposParam,
    theme: z.preprocess(
      (value) => {
        if (value === undefined || value === "") return "github-dark";
        const resolved = resolveThemeId(String(value));
        return resolved ?? String(value).trim().toLowerCase();
      },
      z.enum(THEME_IDS as [string, ...string[]]),
    ),
    layout: selectParam(LAYOUTS, defaultLayout),
    period: z.preprocess(
      (value) => {
        if (value === undefined || value === "") return 30;
        if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value);
        return value;
      },
      z.union([
        z.literal(7),
        z.literal(14),
        z.literal(30),
        z.literal(90),
        z.literal(180),
        z.literal(365),
      ]),
    ),
    title: titleParam,
    show: listParam(SHOW_METRICS, "show metric"),
    hide: listParam(SHOW_METRICS, "hide metric"),
    hide_border: boolParam(false),
    bg_color: hexParam,
    title_color: hexParam,
    text_color: hexParam,
    border_color: hexParam,
    border_radius: intParam(12, 0, 32),
    locale: selectParam(LOCALES, "en"),
    animation: boolParam(false),
    icon: boolParam(true),
    width: z.preprocess((value) => {
      if (value === undefined || value === "") return undefined;
      if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value);
      return value;
    }, z.number().int().min(280).max(960).optional()),
    height: z.preprocess((value) => {
      if (value === undefined || value === "") return undefined;
      if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value);
      return value;
    }, z.number().int().min(100).max(900).optional()),
    rank: boolParam(true),
    format: selectParam(["compact", "full"], "compact"),
    chart: selectParam(CHART_TYPES, "line"),
    limit: intParam(5, 1, 10),
    metric: z.preprocess(
      (value) => (value === undefined || value === "" ? undefined : String(value).toLowerCase()),
      z.enum(METRICS).optional(),
    ),
    type: z.preprocess(
      (value) =>
        value === undefined || value === "" ? undefined : String(value).trim().toLowerCase(),
      z.enum(BADGE_TYPES).optional(),
    ),
    style: selectParam(BADGE_STYLES, "flat"),
    label: z.preprocess(
      (value) => (value === undefined || value === "" ? undefined : value),
      z
        .string()
        .transform(cleanText)
        .refine((value) => value.length <= 24, "must be 24 characters or fewer")
        .transform((value) => (value.length === 0 ? undefined : value))
        .optional(),
    ),
    mode: selectParam(HEATMAP_MODES, "auto"),
    year: z.preprocess((value) => {
      if (value === undefined || value === "") return undefined;
      if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value);
      return value;
    }, z.number().int().min(2000).max(2100).optional()),
    url: z.preprocess(
      (value) => (value === undefined || value === "" ? undefined : value),
      z
        .string()
        .trim()
        .max(500)
        .refine((value) => {
          try {
            const parsed = new URL(value);
            return parsed.protocol === "http:" || parsed.protocol === "https:";
          } catch {
            return false;
          }
        }, "must be an http(s) URL")
        .optional(),
    ),
  });
}

export type CardParams = z.output<ReturnType<typeof createCardParamsSchema>>;

export type ParseResult =
  { success: true; params: CardParams } | { success: false; error: string; field?: string };

export function toSearchParams(
  input: URLSearchParams | Record<string, string | string[] | undefined>,
): URLSearchParams {
  if (input instanceof URLSearchParams) return input;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (Array.isArray(value)) params.set(key, value.join(","));
    else if (value !== undefined) params.set(key, value);
  }
  return params;
}

export function parseCardParams(
  input: URLSearchParams | Record<string, string | string[] | undefined>,
  options: ParseOptions = {},
): ParseResult {
  const search = toSearchParams(input);
  if (options.requireUsername !== false && !rawText(search, "username")) {
    return { success: false, error: 'Query parameter "username" is required.', field: "username" };
  }
  const schema = createCardParamsSchema(options);
  const parsed = schema.safeParse(Object.fromEntries(search.entries()));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path?.[0] ? String(issue.path[0]) : undefined;
    const message = issue?.message ?? "Invalid query parameters.";
    const text = field ? `Invalid value for "${field}": ${message}.` : message;
    return { success: false, error: text, field };
  }
  return { success: true, params: parsed.data as CardParams };
}

/** Parse a permissive boolean-ish value (used by internal routes). */
export function isTruthy(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value !== "string") return false;
  return ["true", "1", "yes", "on"].includes(value.trim().toLowerCase());
}
