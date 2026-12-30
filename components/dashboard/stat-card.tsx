import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight, Minus, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StatDelta {
  direction: "up" | "down" | "new" | "flat" | "none";
  percent: number | null;
  label?: string;
}

const ACCENTS: Record<string, string> = {
  blue: "border-[#6ea8ff]/20 bg-[#6ea8ff]/10 text-[#9ec2ff]",
  violet: "border-violet-400/20 bg-violet-400/10 text-violet-300",
  cyan: "border-cyan-400/20 bg-cyan-400/10 text-cyan-300",
  emerald: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  amber: "border-amber-400/20 bg-amber-400/10 text-amber-300",
};

function deltaText(delta: StatDelta): string {
  if (delta.label) return delta.label;
  if (delta.direction === "new") return "New";
  if (delta.percent === null) return "—";
  const rounded = Math.round(Math.abs(delta.percent) * 10) / 10;
  return `${rounded}%`;
}

export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  accent = "blue",
  delta,
  className,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: LucideIcon;
  accent?: keyof typeof ACCENTS;
  delta?: StatDelta;
  className?: string;
}) {
  const deltaColor =
    delta?.direction === "up"
      ? "text-emerald-300"
      : delta?.direction === "down"
        ? "text-red-300"
        : delta?.direction === "new"
          ? "text-[#9ec2ff]"
          : "text-slate-400";
  const DeltaIcon =
    delta?.direction === "up"
      ? ArrowUpRight
      : delta?.direction === "down"
        ? ArrowDownRight
        : delta?.direction === "new"
          ? Sparkles
          : Minus;
  const hasDelta = Boolean(delta && delta.direction !== "none");

  return (
    <div className={cn("card-surface flex flex-col rounded-2xl p-5", className)}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-slate-400">{label}</span>
        <span
          className={cn(
            "grid size-8 place-items-center rounded-lg border",
            ACCENTS[accent] ?? ACCENTS.blue,
          )}
        >
          <Icon className="size-4" />
        </span>
      </div>
      <div className="mt-3 text-[28px] leading-none font-semibold tracking-[-0.03em] text-white">
        {value}
      </div>
      <div className="mt-3 flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
        {hasDelta && delta && (
          <span className={cn("inline-flex items-center gap-1 font-semibold", deltaColor)}>
            <DeltaIcon className="size-3.5" />
            {deltaText(delta)}
            {delta.direction !== "new" && delta.percent !== null && (
              <span className="font-normal text-slate-500">vs prev.</span>
            )}
          </span>
        )}
        {sub && <span className="text-slate-500">{sub}</span>}
      </div>
    </div>
  );
}
