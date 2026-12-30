"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DeleteAccount({ login }: { login: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/account", { method: "DELETE" });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "Could not delete your account. Nothing was changed — try again.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Nothing was changed — please try again.");
    } finally {
      setPending(false);
    }
  };

  if (!confirming) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs leading-relaxed text-slate-500">
          Permanently delete your account, uninstall linked GitHub Apps and erase all stored
          analytics.
        </p>
        <Button type="button" variant="destructive" size="sm" onClick={() => setConfirming(true)}>
          <Trash2 className="size-3.5" />
          Delete account
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-red-400/25 bg-red-400/[0.06] p-4">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-300" />
        <div className="text-xs leading-relaxed text-red-100">
          <span className="font-semibold">This cannot be undone.</span> Deleting the account for{" "}
          <span className="font-mono">@{login}</span> removes every installation, repository, daily
          traffic record, snapshot, saved component, theme preference and audit event, and attempts
          to uninstall the GitHub App on GitHub.
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" variant="destructive" size="sm" onClick={remove} disabled={pending}>
          {pending ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Trash2 className="size-3.5" />
          )}
          {pending ? "Deleting everything…" : "Yes, delete my account and data"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setConfirming(false)}
          disabled={pending}
        >
          Cancel
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-[11px] text-red-200">
          {error}
        </p>
      )}
    </div>
  );
}
