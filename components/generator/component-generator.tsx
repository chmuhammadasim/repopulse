"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Code2,
  ExternalLink,
  Info,
  Loader2,
  Palette,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/copy-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { COMPONENTS, getComponent } from "@/lib/components-registry";
import { LOCALES, LOCALE_LABELS } from "@/lib/format";
import type { Layout, ShowMetric } from "@/lib/params";
import { SHOW_METRICS } from "@/lib/params";
import { getTheme, resolveThemeId, THEMES } from "@/lib/themes";
import { cn } from "@/lib/utils";

interface ComponentGeneratorProps {
  baseUrl: string;
  defaultUsername?: string;
  initialTheme?: string;
  initialComponent?: string;
}

const METRIC_LABELS: Record<ShowMetric, string> = {
  views: "Views",
  visitors: "Daily uniques",
  clones: "Clones",
  stars: "Stars",
  forks: "Forks",
  followers: "Followers",
  repos: "Repos",
};

const PERIOD_OPTIONS = [7, 14, 30, 90, 180, 365];
const PERIOD_COMPONENTS = new Set([
  "traffic-line",
  "traffic-bar",
  "traffic-growth",
  "repo-heatmap",
]);
const METRIC_COMPONENTS = new Set(["top-repos", "repo-compare"]);
const METRIC_ENDPOINTS = new Set(["/api/stats", "/api/repo", "/api/traffic"]);

function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

interface ColorState {
  bg: string;
  title: string;
  text: string;
  border: string;
}

const EMPTY_COLORS: ColorState = { bg: "", title: "", text: "", border: "" };

function ColorField({
  id,
  label,
  value,
  fallback,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  fallback: string;
  onChange: (value: string) => void;
}) {
  const effective = value || fallback;
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-black/20 px-2.5 py-2">
      <input
        id={id}
        type="color"
        value={effective}
        onChange={(event) => onChange(event.target.value)}
        className="size-8 cursor-pointer rounded-md border border-white/15 bg-transparent p-0.5"
        aria-label={`${label} color picker`}
      />
      <div className="min-w-0">
        <Label htmlFor={id} className="block text-[11px] text-slate-400">
          {label}
        </Label>
        <span className="font-mono text-[11px] text-slate-200 uppercase">{effective}</span>
      </div>
    </div>
  );
}

export function ComponentGenerator({
  baseUrl,
  defaultUsername = "chmuhammadasim",
  initialTheme,
  initialComponent,
}: ComponentGeneratorProps) {
  const idPrefix = useId();
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const validInitialTheme = resolveThemeId(initialTheme) ?? "github-dark";
  const validInitialComponent = COMPONENTS.some((item) => item.id === initialComponent)
    ? (initialComponent as string)
    : "overall-stats";

  const [username, setUsername] = useState(defaultUsername);
  const [repo, setRepo] = useState("");
  const [reposInput, setReposInput] = useState("");
  const [componentId, setComponentId] = useState(validInitialComponent);
  const [themeId, setThemeId] = useState(validInitialTheme);
  const [layout, setLayout] = useState<Layout>("default");
  const [period, setPeriod] = useState(30);
  const [title, setTitle] = useState("");
  const [badgeLabel, setBadgeLabel] = useState("");
  const [metrics, setMetrics] = useState<ShowMetric[]>([...SHOW_METRICS]);
  const [colors, setColors] = useState<ColorState>(EMPTY_COLORS);
  const [borderRadius, setBorderRadius] = useState(12);
  const [hideBorder, setHideBorder] = useState(false);
  const [showIcons, setShowIcons] = useState(true);
  const [animate, setAnimate] = useState(false);
  const [rank, setRank] = useState(true);
  const [locale, setLocale] = useState("en");
  const [format, setFormat] = useState<"compact" | "full">("compact");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [metric, setMetric] = useState("auto");
  const [year, setYear] = useState("");
  const [targetUrl, setTargetUrl] = useState("");

  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [errorUrl, setErrorUrl] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const [presetName, setPresetName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveState, setSaveState] = useState<
    | { kind: "idle" }
    | { kind: "ok"; name: string }
    | { kind: "auth" }
    | { kind: "error"; message: string }
  >({ kind: "idle" });

  const component = getComponent(componentId);
  const theme = getTheme(themeId);
  const isBadge = component.endpoint === "/api/badge";
  const isCompare = component.requiresRepo === "repos";
  const showsRepo = component.requiresRepo !== "none";
  const showsPeriod = PERIOD_COMPONENTS.has(component.id);
  const showsMetric = METRIC_COMPONENTS.has(component.id);
  const showsLayout = component.id === "overall-stats";
  const showsYear = component.id === "year-review-card";
  const showsTargetUrl = component.id === "qr-card";
  const showsMetrics =
    METRIC_ENDPOINTS.has(component.endpoint) && component.id !== "minimal-profile";
  const showsSize = !isBadge;

  const builtParams = useMemo(() => {
    const params = new URLSearchParams();
    const login = username.trim() || "octocat";
    params.set("username", login);

    if (isCompare) {
      const list = reposInput
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
      if (list.length > 0) params.set("repos", list.join(","));
    } else if (showsRepo && repo.trim()) {
      params.set("repo", repo.trim());
    }

    params.set("theme", themeId);
    for (const [key, value] of Object.entries(component.fixedParams ?? {})) {
      params.set(key, value);
    }
    if (showsLayout && layout !== "default") params.set("layout", layout);
    if (showsPeriod && period !== 30) params.set("period", String(period));
    if (showsMetric && metric !== "auto") params.set("metric", metric);
    if (showsYear) {
      const y = Number(year);
      if (Number.isInteger(y) && y >= 2000 && y <= 2100) params.set("year", String(y));
    }
    if (showsTargetUrl && targetUrl.trim()) params.set("url", targetUrl.trim());
    if (isBadge && badgeLabel.trim()) params.set("label", badgeLabel.trim());
    if (!isBadge && title.trim()) params.set("title", title.trim());

    if (showsMetrics && metrics.length !== SHOW_METRICS.length) {
      params.set("show", metrics.join(","));
    }
    if (colors.bg) params.set("bg_color", colors.bg.replace("#", ""));
    if (colors.title) params.set("title_color", colors.title.replace("#", ""));
    if (colors.text) params.set("text_color", colors.text.replace("#", ""));
    if (colors.border) params.set("border_color", colors.border.replace("#", ""));
    if (borderRadius !== 12) params.set("border_radius", String(borderRadius));
    if (hideBorder) params.set("hide_border", "true");
    if (!showIcons) params.set("icon", "false");
    if (animate) params.set("animation", "true");
    if (!rank) params.set("rank", "false");
    if (locale !== "en") params.set("locale", locale);
    if (format === "full") params.set("format", "full");
    if (showsSize) {
      const w = Number(width);
      if (Number.isInteger(w) && w >= 280 && w <= 960) params.set("width", String(w));
      const h = Number(height);
      if (Number.isInteger(h) && h >= 100 && h <= 900) params.set("height", String(h));
    }
    return params;
  }, [
    username,
    isCompare,
    reposInput,
    showsRepo,
    repo,
    themeId,
    component.fixedParams,
    showsLayout,
    layout,
    showsPeriod,
    period,
    showsMetric,
    metric,
    showsYear,
    year,
    showsTargetUrl,
    targetUrl,
    isBadge,
    badgeLabel,
    title,
    showsMetrics,
    metrics,
    colors,
    borderRadius,
    hideBorder,
    showIcons,
    animate,
    rank,
    locale,
    format,
    showsSize,
    width,
    height,
  ]);

  const query = builtParams.toString();
  const liveUrl = `${normalizedBase}${component.endpoint}?${query}`;
  const debouncedUrl = useDebounced(liveUrl, 380);
  const previewSrc = `${debouncedUrl}${nonce ? `${debouncedUrl.includes("?") ? "&" : "?"}_r=${nonce}` : ""}`;

  const markdown = `[![RepoPulse](${liveUrl})](${normalizedBase})`;
  const html = `<a href="${normalizedBase}"><img src="${liveUrl}" alt="RepoPulse ${component.name}" /></a>`;
  const direct = liveUrl;

  const isLoading = loadedUrl !== previewSrc && errorUrl !== previewSrc;

  // A callback ref handles images that finish loading from cache before
  // hydration attaches React's onLoad listener (avoids a stuck spinner).
  const handlePreviewRef = useCallback((node: HTMLImageElement | null) => {
    if (node && node.complete && node.naturalWidth > 0) {
      setLoadedUrl(node.getAttribute("src"));
      setErrorUrl((current) => (current === node.getAttribute("src") ? null : current));
    }
  }, []);

  const toggleMetric = (metricKey: ShowMetric) => {
    setMetrics((current) => {
      if (current.includes(metricKey)) {
        if (current.length === 1) return current;
        return current.filter((item) => item !== metricKey);
      }
      return SHOW_METRICS.filter((item) => item === metricKey || current.includes(item));
    });
  };

  const handleComponentChange = (next: string) => {
    setComponentId(next);
    setSaveState({ kind: "idle" });
  };

  const handleThemeChange = (next: string) => {
    setThemeId(next);
    setColors(EMPTY_COLORS);
  };

  const refreshPreview = () => {
    setErrorUrl(null);
    setLoadedUrl(null);
    setNonce((value) => value + 1);
  };

  const savePreset = async () => {
    const name = (presetName.trim() || component.name).slice(0, 60);
    setSaving(true);
    setSaveState({ kind: "idle" });
    try {
      const body: Record<string, string> = {};
      builtParams.forEach((value, key) => {
        body[key] = value;
      });
      const response = await fetch("/api/card-configs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, endpoint: component.endpoint, params: body }),
      });
      if (response.status === 401) {
        setSaveState({ kind: "auth" });
        return;
      }
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setSaveState({ kind: "error", message: data?.error ?? "Could not save this component." });
        return;
      }
      setSaveState({ kind: "ok", name });
      setPresetName("");
    } catch {
      setSaveState({ kind: "error", message: "Network error. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  const fieldId = (name: string) => `${idPrefix}-${name}`;
  const connectedOnly = component.category === "connected";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] xl:gap-8">
      {/* ------------------------------ Controls ------------------------------ */}
      <div className="card-surface rounded-2xl p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg border border-white/10 bg-white/[0.05] text-[#8bb8ff]">
            <SlidersHorizontal className="size-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-white">Configure your component</h3>
            <p className="text-xs text-slate-400">Every change updates the real SVG endpoint.</p>
          </div>
        </div>

        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={fieldId("username")}>GitHub username</Label>
              <Input
                id={fieldId("username")}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="octocat"
                autoComplete="off"
                spellCheck={false}
                maxLength={39}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={fieldId("component")}>Component</Label>
              <Select value={componentId} onValueChange={handleComponentChange}>
                <SelectTrigger id={fieldId("component")} aria-label="Component">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-80">
                  <SelectGroup>
                    <SelectLabel>Public & connected</SelectLabel>
                    {COMPONENTS.filter((item) => item.category === "public").map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                  <SelectGroup>
                    <SelectLabel>Connected analytics (GitHub App)</SelectLabel>
                    {COMPONENTS.filter((item) => item.category === "connected").map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          {showsRepo && (
            <div className="space-y-1.5">
              <Label htmlFor={fieldId("repo")}>
                {isCompare ? "Repositories to compare (comma-separated)" : "Repository (optional)"}
              </Label>
              {isCompare ? (
                <Input
                  id={fieldId("repo")}
                  value={reposInput}
                  onChange={(event) => setReposInput(event.target.value)}
                  placeholder="pulse-ui, pulse-cli"
                  autoComplete="off"
                  spellCheck={false}
                />
              ) : (
                <Input
                  id={fieldId("repo")}
                  value={repo}
                  onChange={(event) => setRepo(event.target.value)}
                  placeholder="my-project"
                  autoComplete="off"
                  spellCheck={false}
                />
              )}
              <p className="text-[11px] leading-relaxed text-slate-500">
                {isCompare
                  ? "Add two to six repositories. Traffic metrics compare connected public analytics; stars and forks work for any public repo."
                  : "Leave empty to aggregate every opted-in public repository, or enter one repository name."}
              </p>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={fieldId("theme")}>Theme</Label>
              <Select value={themeId} onValueChange={handleThemeChange}>
                <SelectTrigger id={fieldId("theme")} aria-label="Theme">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {THEMES.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="size-3 rounded-full border border-white/25"
                          style={{ background: item.background }}
                        />
                        {item.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {showsLayout ? (
              <div className="space-y-1.5">
                <Label htmlFor={fieldId("layout")}>Layout</Label>
                <Select value={layout} onValueChange={(value) => setLayout(value as Layout)}>
                  <SelectTrigger id={fieldId("layout")} aria-label="Layout">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">Default</SelectItem>
                    <SelectItem value="compact">Compact</SelectItem>
                    <SelectItem value="detailed">Detailed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : showsPeriod ? (
              <div className="space-y-1.5">
                <Label htmlFor={fieldId("period")}>Time period</Label>
                <Select value={String(period)} onValueChange={(value) => setPeriod(Number(value))}>
                  <SelectTrigger id={fieldId("period")} aria-label="Time period">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PERIOD_OPTIONS.map((value) => (
                      <SelectItem key={value} value={String(value)}>
                        Last {value} days
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor={fieldId("locale")}>Locale</Label>
                <Select value={locale} onValueChange={setLocale}>
                  <SelectTrigger id={fieldId("locale")} aria-label="Locale">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LOCALES.map((item) => (
                      <SelectItem key={item} value={item}>
                        {LOCALE_LABELS[item]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {(showsPeriod || showsLayout) && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor={fieldId("locale2")}>Locale</Label>
                <Select value={locale} onValueChange={setLocale}>
                  <SelectTrigger id={fieldId("locale2")} aria-label="Locale">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LOCALES.map((item) => (
                      <SelectItem key={item} value={item}>
                        {LOCALE_LABELS[item]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={fieldId("format")}>Number formatting</Label>
                <Select
                  value={format}
                  onValueChange={(value) => setFormat(value as "compact" | "full")}
                >
                  <SelectTrigger id={fieldId("format")} aria-label="Number formatting">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="compact">Compact (12.4k)</SelectItem>
                    <SelectItem value="full">Full (12,450)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {showsMetric && (
            <div className="space-y-1.5">
              <Label htmlFor={fieldId("metric")}>Ranking metric</Label>
              <Select value={metric} onValueChange={setMetric}>
                <SelectTrigger id={fieldId("metric")} aria-label="Ranking metric">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Auto (views when connected, else stars)</SelectItem>
                  <SelectItem value="views">Views (connected)</SelectItem>
                  <SelectItem value="clones">Clones (connected)</SelectItem>
                  <SelectItem value="stars">Stars (public)</SelectItem>
                  <SelectItem value="forks">Forks (public)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {!showsPeriod && !showsLayout && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor={fieldId("format2")}>Number formatting</Label>
                <Select
                  value={format}
                  onValueChange={(value) => setFormat(value as "compact" | "full")}
                >
                  <SelectTrigger id={fieldId("format2")} aria-label="Number formatting">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="compact">Compact (12.4k)</SelectItem>
                    <SelectItem value="full">Full (12,450)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={fieldId("label")}>
                  {isBadge ? "Badge label (optional)" : "Custom title (optional)"}
                </Label>
                {isBadge ? (
                  <Input
                    id={fieldId("label")}
                    value={badgeLabel}
                    onChange={(event) => setBadgeLabel(event.target.value)}
                    placeholder={component.name}
                    maxLength={24}
                  />
                ) : (
                  <Input
                    id={fieldId("label")}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="My GitHub Analytics"
                    maxLength={80}
                  />
                )}
              </div>
            </div>
          )}

          {(showsPeriod || showsLayout) && (
            <div className="space-y-1.5">
              <Label htmlFor={fieldId("title")}>
                {isBadge ? "Badge label (optional)" : "Custom title (optional)"}
              </Label>
              {isBadge ? (
                <Input
                  id={fieldId("title")}
                  value={badgeLabel}
                  onChange={(event) => setBadgeLabel(event.target.value)}
                  placeholder={component.name}
                  maxLength={24}
                />
              ) : (
                <Input
                  id={fieldId("title")}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={component.name}
                  maxLength={80}
                />
              )}
            </div>
          )}

          {(showsYear || showsTargetUrl) && (
            <div className="grid gap-4 sm:grid-cols-2">
              {showsYear && (
                <div className="space-y-1.5">
                  <Label htmlFor={fieldId("year")}>Year</Label>
                  <Input
                    id={fieldId("year")}
                    type="number"
                    inputMode="numeric"
                    min={2000}
                    max={2100}
                    value={year}
                    onChange={(event) => setYear(event.target.value)}
                    placeholder={String(new Date().getUTCFullYear())}
                  />
                </div>
              )}
              {showsTargetUrl && (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor={fieldId("targetUrl")}>QR target URL (optional)</Label>
                  <Input
                    id={fieldId("targetUrl")}
                    type="url"
                    value={targetUrl}
                    onChange={(event) => setTargetUrl(event.target.value)}
                    placeholder="https://github.com/owner/repo"
                    maxLength={500}
                  />
                  <p className="text-[11px] text-slate-500">
                    Leave empty to encode the GitHub profile or selected repository URL.
                  </p>
                </div>
              )}
            </div>
          )}

          {showsMetrics && (
            <fieldset className="space-y-2">
              <legend className="text-xs font-medium tracking-wide text-slate-300">
                Metrics to show
              </legend>
              <div className="flex flex-wrap gap-2">
                {SHOW_METRICS.map((metricKey) => {
                  const active = metrics.includes(metricKey);
                  return (
                    <button
                      key={metricKey}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleMetric(metricKey)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                        active
                          ? "border-[#6ea8ff]/40 bg-[#6ea8ff]/15 text-[#bcd5ff]"
                          : "border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20 hover:text-slate-200",
                      )}
                    >
                      {active && <Check className="size-3" />}
                      {METRIC_LABELS[metricKey]}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500">
                Views, daily uniques and clones only appear when connected public analytics exist.
                Daily uniques are summed across days and never presented as lifetime unique people.
              </p>
            </fieldset>
          )}

          {/* Colors */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-slate-300">
                <Palette className="size-3.5 text-[#8bb8ff]" />
                Custom colors
              </span>
              <button
                type="button"
                onClick={() => setColors(EMPTY_COLORS)}
                className="text-[11px] font-medium text-slate-400 underline-offset-4 transition-colors hover:text-white hover:underline disabled:opacity-40"
                disabled={Object.values(colors).every((value) => !value)}
              >
                Reset to theme
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <ColorField
                id={fieldId("color-bg")}
                label="Background"
                value={colors.bg}
                fallback={theme.background}
                onChange={(value) => setColors((current) => ({ ...current, bg: value }))}
              />
              <ColorField
                id={fieldId("color-title")}
                label="Title"
                value={colors.title}
                fallback={theme.title}
                onChange={(value) => setColors((current) => ({ ...current, title: value }))}
              />
              <ColorField
                id={fieldId("color-text")}
                label="Text"
                value={colors.text}
                fallback={theme.text}
                onChange={(value) => setColors((current) => ({ ...current, text: value }))}
              />
              <ColorField
                id={fieldId("color-border")}
                label="Border"
                value={colors.border}
                fallback={theme.border}
                onChange={(value) => setColors((current) => ({ ...current, border: value }))}
              />
            </div>
          </div>

          {/* Shape & behavior */}
          <div className="space-y-4 rounded-xl border border-white/10 bg-black/15 p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor={fieldId("radius")}>Border radius</Label>
                  <span className="font-mono text-[11px] text-slate-400">{borderRadius}px</span>
                </div>
                <input
                  id={fieldId("radius")}
                  type="range"
                  min={0}
                  max={32}
                  step={1}
                  value={borderRadius}
                  onChange={(event) => setBorderRadius(Number(event.target.value))}
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-[#6ea8ff]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {showsSize && (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor={fieldId("width")}>Width (px)</Label>
                      <Input
                        id={fieldId("width")}
                        type="number"
                        inputMode="numeric"
                        min={280}
                        max={960}
                        value={width}
                        onChange={(event) => setWidth(event.target.value)}
                        placeholder="Auto"
                        className="h-9"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={fieldId("height")}>Height (px)</Label>
                      <Input
                        id={fieldId("height")}
                        type="number"
                        inputMode="numeric"
                        min={100}
                        max={900}
                        value={height}
                        onChange={(event) => setHeight(event.target.value)}
                        placeholder="Auto"
                        className="h-9"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  id: fieldId("switch-border"),
                  label: "Show border",
                  checked: !hideBorder,
                  onChange: (checked: boolean) => setHideBorder(!checked),
                },
                {
                  id: fieldId("switch-icons"),
                  label: "Show icons",
                  checked: showIcons,
                  onChange: setShowIcons,
                },
                {
                  id: fieldId("switch-animate"),
                  label: "Subtle animation",
                  checked: animate,
                  onChange: setAnimate,
                },
                {
                  id: fieldId("switch-rank"),
                  label: "Impact score (card)",
                  checked: rank,
                  onChange: setRank,
                },
              ].map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2"
                >
                  <Label htmlFor={item.id} className="cursor-pointer text-xs text-slate-300">
                    {item.label}
                  </Label>
                  <Switch id={item.id} checked={item.checked} onCheckedChange={item.onChange} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ------------------------------ Preview ------------------------------ */}
      <div className="min-w-0 space-y-4">
        <div className="card-surface overflow-hidden rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <span className="relative inline-flex size-2 rounded-full bg-emerald-400">
                <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400/60" />
              </span>
              <span className="text-xs font-semibold tracking-wide text-slate-200">
                Live SVG preview
              </span>
              <Badge variant={connectedOnly ? "violet" : "success"}>
                {component.badge ?? "Live"}
              </Badge>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={refreshPreview}
                aria-label="Refresh preview"
                title="Refresh preview"
              >
                <RefreshCw className={cn("size-3.5", isLoading && "animate-spin")} />
              </Button>
              <Button asChild variant="ghost" size="icon-sm">
                <a
                  href={liveUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label="Open SVG in a new tab"
                  title="Open SVG in a new tab"
                >
                  <ExternalLink className="size-3.5" />
                </a>
              </Button>
            </div>
          </div>

          <div className="preview-stage bg-dots relative flex min-h-[320px] items-center justify-center p-5 sm:p-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={previewSrc}
              ref={handlePreviewRef}
              src={previewSrc}
              alt={`Live preview of ${component.name} for ${username || "GitHub user"}`}
              className={cn(
                "h-auto max-w-full rounded-xl shadow-[0_24px_70px_-30px_rgba(0,0,0,0.95)] transition-opacity duration-300",
                isLoading || errorUrl === previewSrc ? "opacity-0" : "opacity-100",
              )}
              onLoad={() => {
                setLoadedUrl(previewSrc);
                setErrorUrl(null);
              }}
              onError={() => setErrorUrl(previewSrc)}
            />
            {isLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-400">
                <Loader2 className="size-5 animate-spin text-[#8bb8ff]" />
                <span className="text-xs">Rendering live SVG from the API…</span>
              </div>
            )}
            {errorUrl === previewSrc && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-slate-300">
                <Info className="size-5 text-amber-300" />
                <p className="text-sm font-medium">Preview could not be loaded.</p>
                <p className="max-w-sm text-xs text-slate-400">
                  Check the username, repository names and parameters, then refresh the preview.
                </p>
              </div>
            )}
          </div>

          <div className="flex items-start gap-2.5 border-t border-white/[0.07] bg-white/[0.015] px-5 py-3 text-[11px] leading-relaxed text-slate-400">
            <Sparkles className="mt-0.5 size-3.5 shrink-0 text-[#8bb8ff]" />
            {connectedOnly ? (
              <p>
                Connected components only show real traffic after the repository owner installs the
                GitHub App, runs a sync, and opts the repository in. Until then this preview shows
                the honest live guest state — never fabricated numbers.
              </p>
            ) : (
              <p>
                This preview is the actual SVG returned by{" "}
                <code className="font-mono text-slate-300">{component.endpoint}</code> with your
                parameters. GitHub caches README images, so updates can lag behind a sync.
              </p>
            )}
          </div>
        </div>

        {/* Code output */}
        <div className="card-surface rounded-2xl p-5">
          <Tabs defaultValue="markdown">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Code2 className="size-4 text-[#8bb8ff]" />
                <span className="text-xs font-semibold tracking-wide text-slate-200">
                  Embed code
                </span>
              </div>
              <TabsList>
                <TabsTrigger value="markdown">Markdown</TabsTrigger>
                <TabsTrigger value="html">HTML</TabsTrigger>
                <TabsTrigger value="url">Direct SVG</TabsTrigger>
              </TabsList>
            </div>
            <TabsContent value="markdown" className="mt-3">
              <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-black/35 p-3">
                <code className="min-w-0 flex-1 font-mono text-[11.5px] leading-relaxed break-all text-slate-200">
                  {markdown}
                </code>
                <CopyButton text={markdown} label="Copy Markdown" copiedLabel="Copied!" />
              </div>
            </TabsContent>
            <TabsContent value="html" className="mt-3">
              <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-black/35 p-3">
                <code className="min-w-0 flex-1 font-mono text-[11.5px] leading-relaxed break-all text-slate-200">
                  {html}
                </code>
                <CopyButton text={html} label="Copy HTML" copiedLabel="Copied!" />
              </div>
            </TabsContent>
            <TabsContent value="url" className="mt-3">
              <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-black/35 p-3">
                <code className="min-w-0 flex-1 font-mono text-[11.5px] leading-relaxed break-all text-slate-200">
                  {direct}
                </code>
                <CopyButton text={direct} label="Copy URL" copiedLabel="Copied!" />
              </div>
            </TabsContent>
          </Tabs>

          <div className="mt-5 border-t border-white/[0.07] pt-4">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <Label htmlFor={fieldId("preset")} className="sr-only">
                  Preset name
                </Label>
                <Input
                  id={fieldId("preset")}
                  value={presetName}
                  onChange={(event) => setPresetName(event.target.value)}
                  placeholder={`Preset name (default: ${component.name})`}
                  maxLength={60}
                  className="h-9"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={savePreset}
                disabled={saving}
              >
                {saving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                Save to dashboard
              </Button>
            </div>
            {saveState.kind === "ok" && (
              <p className="mt-2 text-[11px] text-emerald-300">
                Saved “{saveState.name}”.{" "}
                <Link
                  href="/dashboard/components"
                  className="underline underline-offset-2 hover:text-emerald-200"
                >
                  View saved components
                </Link>
              </p>
            )}
            {saveState.kind === "auth" && (
              <p className="mt-2 text-[11px] text-amber-300">
                <Link
                  href="/signin?callbackUrl=/generator"
                  className="underline underline-offset-2 hover:text-amber-200"
                >
                  Sign in with GitHub
                </Link>{" "}
                to save component presets to your dashboard.
              </p>
            )}
            {saveState.kind === "error" && (
              <p className="mt-2 text-[11px] text-red-300">{saveState.message}</p>
            )}
            {saveState.kind === "idle" && (
              <p className="mt-2 text-[11px] text-slate-500">
                No account is needed to copy the embed code. Saving presets requires GitHub sign-in.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
