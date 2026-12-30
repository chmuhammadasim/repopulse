"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SyncReportLike {
  status?: string;
  totals?: {
    repositoriesSynced?: number;
    repositoriesFailed?: number;
    repositoriesSkipped?: number;
  };
}

export function SyncButton({
  installationId,
  label = "Sync now",
  variant = "secondary",
  size = "sm",
  className,
}: {
  installationId: string;
  label?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const run = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const response = await fetch(
        `/api/installations/${encodeURIComponent(installationId)}/sync`,
        { method: "POST", headers: { Accept: "application/json" } },
      );
      const data = (await response.json().catch(() => null)) as {
        report?: SyncReportLike;
        error?: string;
      } | null;
      if (response.ok && data?.report) {
        const synced = data.report.totals?.repositoriesSynced ?? 0;
        const failed = data.report.totals?.repositoriesFailed ?? 0;
        const skipped = data.report.totals?.repositoriesSkipped ?? 0;
        const text = [
          `${synced} synced`,
          failed > 0 ? `${failed} failed` : null,
          skipped > 0 ? `${skipped} deferred` : null,
        ]
          .filter(Boolean)
          .join(" · ");
        setMessage({
          kind: data.report.status === "FAILED" ? "error" : failed > 0 ? "error" : "ok",
          text:
            data.report.status === "FAILED"
              ? `Sync failed${text ? ` (${text})` : ""}`
              : `Sync ${data.report.status?.toLowerCase() ?? "done"}: ${text}`,
        });
        router.refresh();
      } else if (response.status === 409) {
        setMessage({ kind: "error", text: "A sync is already running." });
      } else if (response.status === 429) {
        setMessage({ kind: "error", text: "Too many sync requests. Wait a moment." });
      } else if (response.status === 503) {
        setMessage({ kind: "error", text: "GitHub App is not configured on this server." });
      } else if (response.status === 401) {
        setMessage({ kind: "error", text: "Your session expired. Sign in again." });
      } else {
        setMessage({ kind: "error", text: data?.error ?? "Sync failed. Try again." });
      }
    } catch {
      setMessage({ kind: "error", text: "Network error while starting sync." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <span className={cn("inline-flex flex-wrap items-center gap-2", className)}>
      <Button type="button" variant={variant} size={size} onClick={run} disabled={loading}>
        <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
        {loading ? "Syncing…" : label}
      </Button>
      {message && (
        <span
          role="status"
          className={cn(
            "text-[11px]",
            message.kind === "ok" ? "text-emerald-300" : "text-amber-300",
          )}
        >
          {message.text}
        </span>
      )}
    </span>
  );
}
