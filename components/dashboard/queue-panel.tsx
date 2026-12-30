"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface QueueSummary {
  total: number;
  queued: number;
  running: number;
  retrying: number;
  succeeded: number;
  deadLetters: number;
  dueRetries: number;
}

interface DeadLetter {
  repositoryId: string;
  fullName: string;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  updatedAt: string;
}

interface QueueResponse {
  canManage?: boolean;
  summary?: QueueSummary;
  deadLetters?: DeadLetter[];
  error?: string;
}

export function QueuePanel({ installationId }: { installationId: string }) {
  const [data, setData] = useState<QueueResponse | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(`/api/installations/${installationId}/queue`, { cache: "no-store" })
      .then(async (response) => {
        const payload = (await response.json().catch(() => ({}))) as QueueResponse;
        if (!active) return;
        if (!response.ok) {
          setError(payload.error ?? "Could not load sync queue");
          return;
        }
        setData(payload);
        setError(null);
      })
      .catch(() => {
        if (active) setError("Network error while loading sync queue");
      });
    return () => {
      active = false;
    };
  }, [installationId, reloadToken]);

  function reload() {
    setReloadToken((value) => value + 1);
  }

  const requeue = async (action: "retry" | "retry-all", repositoryId?: string) => {
    setBusy(repositoryId ?? action);
    setError(null);
    try {
      const response = await fetch(`/api/installations/${installationId}/queue`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "retry" ? { action, repositoryId } : { action: "retry-all" },
        ),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? "Could not requeue repository");
        return;
      }
      reload();
    } catch {
      setError("Network error while requeuing");
    } finally {
      setBusy(null);
    }
  };

  const summary = data?.summary;
  const deadLetters = data?.deadLetters ?? [];

  return (
    <div className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
          <RefreshCw className="size-3.5 text-[#9ec2ff]" />
          Sync queue
        </div>
        {summary && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline">{summary.queued} queued</Badge>
            {summary.retrying > 0 && <Badge variant="warning">{summary.retrying} retrying</Badge>}
            <Badge variant="secondary">{summary.succeeded} ok</Badge>
            {summary.deadLetters > 0 && (
              <Badge variant="danger">{summary.deadLetters} dead-letter</Badge>
            )}
          </div>
        )}
      </div>

      {!summary && !error && (
        <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
          <Loader2 className="size-3 animate-spin" /> Loading queue health…
        </div>
      )}

      {summary && summary.total === 0 && (
        <p className="mt-2 text-[11px] text-slate-500">
          No repository sync tasks recorded yet. Tasks appear after the first sync.
        </p>
      )}

      {deadLetters.length > 0 && (
        <div className="mt-2.5">
          <ul className="space-y-1.5">
            {deadLetters.map((task) => (
              <li
                key={task.repositoryId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-400/15 bg-red-400/[0.04] px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-red-100">
                    <AlertTriangle className="size-3 text-red-300" />
                    <span className="truncate">{task.fullName}</span>
                    <span className="font-mono text-[10px] text-red-200/70">
                      {task.attempts}/{task.maxAttempts}
                    </span>
                  </div>
                  {task.lastError && (
                    <p className="mt-0.5 line-clamp-1 text-[10px] text-red-200/70">
                      {task.lastError}
                    </p>
                  )}
                </div>
                {data?.canManage && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="h-7 px-2 text-[11px]"
                    disabled={busy !== null}
                    onClick={() => requeue("retry", task.repositoryId)}
                  >
                    {busy === task.repositoryId ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <RefreshCw className="size-3" />
                    )}
                    Retry
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {data?.canManage && deadLetters.length > 1 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="mt-2 h-7 px-2 text-[11px]"
              disabled={busy !== null}
              onClick={() => requeue("retry-all")}
            >
              {busy === "retry-all" ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <RefreshCw className="size-3" />
              )}
              Retry all dead-letter tasks
            </Button>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2 text-[11px] text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
