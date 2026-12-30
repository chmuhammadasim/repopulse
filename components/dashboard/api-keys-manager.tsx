"use client";

import { useEffect, useState } from "react";
import { Check, Copy, KeyRound, Loader2, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateTime } from "@/lib/format";

interface ApiKeyRow {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: string | null;
  createdAt: string;
}

interface ApiKeysResponse {
  keys?: ApiKeyRow[];
  maxActive?: number;
  token?: string;
  error?: string;
}

export function ApiKeysManager() {
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [maxActive, setMaxActive] = useState(10);
  const [name, setName] = useState("");
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/api-keys", { cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json().catch(() => ({}))) as ApiKeysResponse;
        if (!active) return;
        if (!response.ok) {
          setError(data.error ?? "Could not load API keys");
          return;
        }
        setKeys(data.keys ?? []);
        setMaxActive(data.maxActive ?? 10);
      })
      .catch(() => {
        if (active) setError("Could not load API keys");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadToken]);

  function reload() {
    setReloadToken((value) => value + 1);
  }

  async function createKey(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Enter a name for the key");
      return;
    }
    setBusy(true);
    setError(null);
    setCreatedToken(null);
    try {
      const response = await fetch("/api/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await response.json()) as ApiKeysResponse;
      if (!response.ok) {
        setError(data.error ?? "Could not create API key");
        return;
      }
      setName("");
      setCreatedToken(data.token ?? null);
      reload();
    } catch {
      setError("Could not create API key");
    } finally {
      setBusy(false);
    }
  }

  async function revokeKey(id: string) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/api-keys/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = (await response.json()) as ApiKeysResponse;
      if (!response.ok) {
        setError(data.error ?? "Could not revoke API key");
        return;
      }
      reload();
    } catch {
      setError("Could not revoke API key");
    } finally {
      setBusy(false);
    }
  }

  async function copyToken() {
    if (!createdToken) return;
    try {
      await navigator.clipboard.writeText(createdToken);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy to clipboard");
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={createKey} className="flex flex-wrap items-end gap-2.5">
        <div className="min-w-[220px] flex-1 space-y-1.5">
          <Label htmlFor="api-key-name">New key name</Label>
          <Input
            id="api-key-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="CI dashboard sync"
            maxLength={64}
            disabled={busy}
          />
        </div>
        <Button type="submit" size="sm" disabled={busy || keys.length >= maxActive}>
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
          Create key
        </Button>
      </form>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-400/25 bg-red-400/[0.08] px-3 py-2 text-xs text-red-200"
        >
          {error}
        </p>
      )}

      {createdToken && (
        <div className="rounded-xl border border-emerald-400/25 bg-emerald-400/[0.07] p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-200">
            <KeyRound className="size-3.5" />
            New API key created — copy it now, it will not be shown again
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-[11px] text-emerald-100">
              {createdToken}
            </code>
            <Button type="button" size="sm" variant="secondary" onClick={copyToken}>
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <p className="mt-2 text-[11px] text-emerald-200/75">
            Send it as <code className="font-mono">Authorization: Bearer &lt;key&gt;</code> to{" "}
            <code className="font-mono">/api/v1</code>.
          </p>
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="size-3.5 animate-spin" /> Loading API keys...
        </div>
      ) : keys.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-slate-500">
          No active API keys. Create one to read your installations, repositories and analytics from
          scripts or dashboards.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
          <table className="w-full text-left text-xs">
            <thead className="bg-white/[0.03] text-[10px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Prefix</th>
                <th className="px-3 py-2 font-medium">Created</th>
                <th className="px-3 py-2 font-medium">Last used</th>
                <th className="px-3 py-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {keys.map((key) => (
                <tr key={key.id} className="border-t border-white/[0.06]">
                  <td className="px-3 py-2.5 text-slate-200">{key.name}</td>
                  <td className="px-3 py-2.5">
                    <Badge variant="outline" className="font-mono">
                      rp_live_{key.prefix}_...
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5 text-slate-500">{formatDateTime(key.createdAt)}</td>
                  <td className="px-3 py-2.5 text-slate-500">
                    {key.lastUsedAt ? formatDateTime(key.lastUsedAt) : "Never"}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => revokeKey(key.id)}
                      aria-label={`Revoke ${key.name}`}
                    >
                      <Trash2 className="size-3.5" />
                      Revoke
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-[11px] leading-relaxed text-slate-500">
        Keys inherit your current read access to every installation you own or belong to. Revoking
        is immediate. Active keys: {keys.length}/{maxActive}.
      </p>
    </div>
  );
}
