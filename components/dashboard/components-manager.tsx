"use client";

import { useState } from "react";
import Link from "next/link";
import { Blocks, ExternalLink, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CopyButton } from "@/components/copy-button";
import { COMPONENTS } from "@/lib/components-registry";
import { formatDateTime } from "@/lib/format";

export interface SavedConfig {
  id: string;
  name: string;
  endpoint: string;
  params: Record<string, string | number | boolean>;
  updatedAt: string;
}

function buildUrl(
  baseUrl: string,
  endpoint: string,
  params: Record<string, string | number | boolean>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const qs = search.toString();
  return `${baseUrl}${endpoint}${qs ? `?${qs}` : ""}`;
}

function generatorHref(config: SavedConfig): string {
  const params = config.params;
  const match = COMPONENTS.find((component) => {
    if (component.endpoint !== config.endpoint) return false;
    const fixed = component.fixedParams ?? {};
    const fixedMatch = Object.entries(fixed).every(
      ([key, value]) => String(params[key] ?? "") === value,
    );
    const layoutOk =
      component.id === "overall-stats"
        ? params.layout === undefined || params.layout !== "minimal"
        : true;
    return fixedMatch && layoutOk;
  });
  const search = new URLSearchParams();
  if (match) search.set("component", match.id);
  if (typeof params.theme === "string") search.set("theme", params.theme);
  if (typeof params.username === "string") search.set("username", params.username);
  return `/generator?${search.toString()}`;
}

export function ComponentsManager({
  initialConfigs,
  baseUrl,
}: {
  initialConfigs: SavedConfig[];
  baseUrl: string;
}) {
  const base = baseUrl.replace(/\/+$/, "");
  const [configs, setConfigs] = useState(initialConfigs);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const startEdit = (config: SavedConfig) => {
    setEditingId(config.id);
    setEditName(config.name);
    setConfirmDeleteId(null);
    setError(null);
  };

  const saveEdit = async (config: SavedConfig) => {
    const name = editName.trim();
    if (!name) {
      setError("Name cannot be empty.");
      return;
    }
    setBusyId(config.id);
    setError(null);
    try {
      const response = await fetch(`/api/card-configs/${encodeURIComponent(config.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "Could not rename this component.");
        return;
      }
      setConfigs((current) =>
        current.map((item) => (item.id === config.id ? { ...item, name } : item)),
      );
      setEditingId(null);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (config: SavedConfig) => {
    setBusyId(config.id);
    setError(null);
    try {
      const response = await fetch(`/api/card-configs/${encodeURIComponent(config.id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "Could not delete this component.");
        return;
      }
      setConfigs((current) => current.filter((item) => item.id !== config.id));
      setConfirmDeleteId(null);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-[#8bb8ff] uppercase">
            Dashboard
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-white">
            Saved components
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
            Presets saved from the generator. Each one renders live from the current API and your
            repository data — nothing is frozen.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{configs.length} / 50 saved</Badge>
          <Button asChild size="sm">
            <Link href="/generator">
              <Plus className="size-3.5" />
              New component
            </Link>
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-400/25 bg-red-400/[0.08] px-4 py-3 text-xs text-red-200"
        >
          {error}
        </div>
      )}

      {configs.length === 0 ? (
        <div className="card-surface flex flex-col items-center rounded-2xl px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-[#9ec2ff]">
            <Blocks className="size-5" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-white">No saved components yet</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-400">
            Design a card in the generator and press{" "}
            <span className="text-slate-200">Save to dashboard</span>. Presets remember the
            component, theme, colors, metrics and sizing so you can reuse them in any README.
          </p>
          <Button asChild className="mt-5">
            <Link href="/generator">
              Open the generator
              <Plus className="size-4" />
            </Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {configs.map((config) => {
            const url = buildUrl(base, config.endpoint, config.params);
            const markdown = `[![RepoPulse](${url})](${base})`;
            const html = `<a href="${base}"><img src="${url}" alt="RepoPulse ${config.name}" /></a>`;
            const editing = editingId === config.id;
            const confirming = confirmDeleteId === config.id;
            return (
              <article
                key={config.id}
                className="card-surface flex flex-col overflow-hidden rounded-2xl"
              >
                <div className="preview-stage bg-dots flex min-h-[190px] items-center justify-center overflow-hidden p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={`Live preview of ${config.name}`}
                    loading="lazy"
                    className="h-auto max-h-[230px] w-auto max-w-full rounded-lg shadow-xl shadow-black/50"
                  />
                </div>
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    {editing ? (
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <Input
                          value={editName}
                          onChange={(event) => setEditName(event.target.value)}
                          maxLength={60}
                          className="h-8 text-xs"
                          aria-label="Component name"
                          autoFocus
                        />
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="secondary"
                          onClick={() => saveEdit(config)}
                          disabled={busyId === config.id}
                          aria-label="Save name"
                        >
                          <Save className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => setEditingId(null)}
                          aria-label="Cancel rename"
                        >
                          <X className="size-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <div className="min-w-0">
                        <h2 className="truncate text-sm font-semibold text-white">{config.name}</h2>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[10.5px] text-slate-500">
                          <code className="font-mono text-slate-400">{config.endpoint}</code>
                          <span>· updated {formatDateTime(config.updatedAt)}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {confirming ? (
                    <div className="rounded-xl border border-red-400/25 bg-red-400/[0.06] p-3">
                      <p className="text-xs text-red-200">
                        Delete “{config.name}”? The embed links you already copied keep working.
                      </p>
                      <div className="mt-2 flex gap-2">
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => remove(config)}
                          disabled={busyId === config.id}
                        >
                          {busyId === config.id ? "Deleting…" : "Delete"}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-auto flex flex-wrap items-center gap-2">
                      <CopyButton text={markdown} label="Copy Markdown" copiedLabel="Copied!" />
                      <CopyButton
                        text={html}
                        label="Copy HTML"
                        copiedLabel="Copied!"
                        variant="ghost"
                      />
                      <Button asChild variant="ghost" size="sm">
                        <Link href={generatorHref(config)}>
                          <ExternalLink className="size-3.5" />
                          Edit in generator
                        </Link>
                      </Button>
                      <span className="ml-auto flex items-center gap-1">
                        {!editing && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => startEdit(config)}
                            aria-label={`Rename ${config.name}`}
                            title="Rename"
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => {
                            setConfirmDeleteId(config.id);
                            setEditingId(null);
                          }}
                          aria-label={`Delete ${config.name}`}
                          title="Delete"
                          className="text-slate-400 hover:text-red-300"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </span>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
