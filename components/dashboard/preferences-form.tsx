"use client";

import { useState } from "react";
import { Check, Loader2, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { THEMES, getTheme } from "@/lib/themes";

export function PreferencesForm({ initialTheme }: { initialTheme: string }) {
  const [themeId, setThemeId] = useState(initialTheme);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const theme = getTheme(themeId);

  const save = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const response = await fetch("/api/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: themeId }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setStatus({ kind: "error", text: data?.error ?? "Could not save your preference." });
        return;
      }
      setStatus({
        kind: "ok",
        text: "Default theme saved. The generator will start with this theme.",
      });
    } catch {
      setStatus({ kind: "error", text: "Network error. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,260px)_1fr] sm:items-end">
        <div className="space-y-1.5">
          <label htmlFor="default-theme" className="text-xs font-medium text-slate-300">
            Theme
          </label>
          <Select value={themeId} onValueChange={setThemeId}>
            <SelectTrigger id="default-theme" aria-label="Default theme">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {THEMES.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <div
            className="flex items-center justify-between gap-3 rounded-xl border p-3.5"
            style={{ backgroundColor: theme.background, borderColor: theme.border }}
          >
            <div>
              <div className="text-[11px] font-semibold" style={{ color: theme.title }}>
                GitHub Analytics
              </div>
              <div
                className="mt-1 font-mono text-lg leading-none font-bold"
                style={{ color: theme.text }}
              >
                12.4k
              </div>
              <div className="mt-1.5 text-[9px]" style={{ color: theme.muted }}>
                Views · sample
              </div>
            </div>
            <div className="flex gap-1.5">
              {[theme.title, theme.accent, theme.accent2, theme.accent3].map((color, index) => (
                <span
                  key={`${color}-${index}`}
                  className="size-5 rounded-full border border-white/20"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="sm" onClick={save} disabled={saving}>
          {saving ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Palette className="size-3.5" />
          )}
          Save default theme
        </Button>
        {status && (
          <span
            role="status"
            className={`inline-flex items-center gap-1 text-[11px] ${
              status.kind === "ok" ? "text-emerald-300" : "text-red-300"
            }`}
          >
            {status.kind === "ok" && <Check className="size-3.5" />}
            {status.text}
          </span>
        )}
      </div>
    </div>
  );
}
