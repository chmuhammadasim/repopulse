"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Globe } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export function PrivacyToggle({
  repositoryId,
  initialPublic,
  isPrivate,
}: {
  repositoryId: string;
  initialPublic: boolean;
  isPrivate: boolean;
}) {
  const router = useRouter();
  const [checked, setChecked] = useState(initialPublic && !isPrivate);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = async (next: boolean) => {
    if (isPrivate || pending) return;
    const previous = checked;
    setChecked(next);
    setPending(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/repositories/${encodeURIComponent(repositoryId)}/privacy`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isPublic: next }),
        },
      );
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setChecked(previous);
        setError(data?.error ?? "Could not update public analytics.");
        return;
      }
      router.refresh();
    } catch {
      setChecked(previous);
      setError("Network error. Please try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-start gap-2.5">
          <span
            className={cn(
              "mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border",
              isPrivate
                ? "border-white/10 bg-white/[0.03] text-slate-500"
                : checked
                  ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-300"
                  : "border-white/10 bg-white/[0.04] text-slate-400",
            )}
          >
            {isPrivate || !checked ? <Lock className="size-3.5" /> : <Globe className="size-3.5" />}
          </span>
          <div>
            <label
              htmlFor={`privacy-${repositoryId}`}
              className={cn("text-sm font-medium", isPrivate ? "text-slate-400" : "text-slate-100")}
            >
              Public README analytics
            </label>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
              {isPrivate
                ? "Private repositories can never be published in public cards."
                : checked
                  ? "Opted in — public cards for this repository now show real traffic."
                  : "Off — this repository is excluded from all public cards."}
            </p>
          </div>
        </div>
        <Switch
          id={`privacy-${repositoryId}`}
          checked={checked}
          disabled={isPrivate || pending}
          onCheckedChange={update}
          aria-label="Enable public README analytics for this repository"
        />
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
