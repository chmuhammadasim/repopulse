"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DisconnectButton({
  installationId,
  accountLogin,
  className,
}: {
  installationId: string;
  accountLogin: string;
  className?: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const disconnect = async () => {
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/installations/${encodeURIComponent(installationId)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "Could not disconnect this installation.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPending(false);
    }
  };

  if (!confirming) {
    return (
      <div className={className}>
        <Button type="button" variant="destructive" size="sm" onClick={() => setConfirming(true)}>
          <Unplug className="size-3.5" />
          Disconnect
        </Button>
        {error && <p className="mt-1.5 text-[11px] text-red-300">{error}</p>}
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="rounded-xl border border-red-400/25 bg-red-400/[0.06] p-3">
        <p className="text-xs leading-relaxed text-red-200">
          Disconnect <span className="font-semibold">{accountLogin}</span>? GitHub access is revoked
          and all stored traffic history for these repositories is deleted permanently.
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={disconnect}
            disabled={pending}
          >
            {pending ? "Disconnecting…" : "Yes, disconnect"}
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
        {error && <p className="mt-1.5 text-[11px] text-red-300">{error}</p>}
      </div>
    </div>
  );
}
