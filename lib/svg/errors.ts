import { t } from "@/lib/i18n";
import {
  emptyState,
  resolveNoticeOptions,
  type IconName,
  type RenderOptions,
} from "@/lib/svg/core";

export type NoticeKind =
  | "invalid"
  | "userNotFound"
  | "repoNotFound"
  | "unavailable"
  | "rateLimit"
  | "generic"
  | "noTraffic"
  | "noPublicData"
  | "noData"
  | "privateRepo";

interface NoticeContent {
  title: string;
  message: string;
  icon: IconName;
  accent?: (o: RenderOptions) => string;
}

function contentFor(
  o: RenderOptions,
  kind: NoticeKind,
  customTitle?: string,
  customMessage?: string,
): NoticeContent {
  const locale = o.locale;
  switch (kind) {
    case "invalid":
      return {
        title: customTitle ?? t(locale, "invalidConfig"),
        message: customMessage ?? t(locale, "invalidConfigHint"),
        icon: "alert",
        accent: (opts) => opts.theme.negative,
      };
    case "userNotFound":
      return {
        title: t(locale, "userNotFound"),
        message: customMessage ?? t(locale, "userNotFoundBody"),
        icon: "user",
        accent: (opts) => opts.theme.negative,
      };
    case "repoNotFound":
      return {
        title: t(locale, "repoNotFound"),
        message: customMessage ?? t(locale, "repoNotFoundBody"),
        icon: "repo",
        accent: (opts) => opts.theme.negative,
      };
    case "unavailable":
      return {
        title: t(locale, "unavailableTitle"),
        message: customMessage ?? t(locale, "unavailableBody"),
        icon: "alert",
        accent: (opts) => opts.theme.negative,
      };
    case "rateLimit":
      return {
        title: t(locale, "rateLimitTitle"),
        message: customMessage ?? t(locale, "rateLimitBody"),
        icon: "clock",
        accent: (opts) => opts.theme.title,
      };
    case "generic":
      return {
        title: t(locale, "genericErrorTitle"),
        message: customMessage ?? t(locale, "genericErrorBody"),
        icon: "alert",
        accent: (opts) => opts.theme.negative,
      };
    case "noPublicData":
      return {
        title: t(locale, "noPublicData"),
        message: customMessage ?? t(locale, "noPublicDataBody"),
        icon: "lock",
      };
    case "noData":
      return {
        title: t(locale, "noDataTitle"),
        message: customMessage ?? t(locale, "noDataBody"),
        icon: "pulse",
      };
    case "privateRepo":
      return {
        title: t(locale, "privateNotPublic"),
        message: customMessage ?? t(locale, "privateNotPublicBody"),
        icon: "lock",
      };
    case "noTraffic":
    default:
      return {
        title: t(locale, "noTrafficTitle"),
        message: customMessage ?? `${t(locale, "noTrafficBody")} ${t(locale, "noTrafficHint")}`,
        icon: "lock",
      };
  }
}

/** Friendly SVG state card for errors and "not connected" situations. */
export function renderNotice(
  o: RenderOptions,
  kind: NoticeKind,
  options: { title?: string; message?: string; width?: number; height?: number } = {},
): string {
  const width = options.width ?? o.width ?? 480;
  const height = Math.max(210, options.height ?? o.height ?? 0);
  const content = contentFor(o, kind, options.title, options.message);
  return emptyState(o, {
    width,
    height,
    title: content.title,
    message: content.message,
    icon: content.icon,
    accent: content.accent ? content.accent(o) : o.theme.title,
  });
}

/** Used when query parameters fail validation and no full options exist yet. */
export function renderInvalidParamsCard(
  rawTheme: string | null | undefined,
  rawLocale: string | null | undefined,
  message: string,
): string {
  const o = resolveNoticeOptions({ theme: rawTheme, locale: rawLocale });
  return renderNotice(o, "invalid", { message });
}
