import Link from "next/link";
import { Activity } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({
  className,
  href = "/",
  compact = false,
}: {
  className?: string;
  href?: string;
  compact?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
        className,
      )}
      aria-label="RepoPulse home"
    >
      <span className="relative grid size-8 place-items-center rounded-[10px] bg-gradient-to-br from-[#7bdcff] via-[#6d8dff] to-[#b583ff] shadow-[0_8px_24px_-8px_rgba(110,168,255,0.8)]">
        <Activity className="size-[17px] text-[#05070d]" strokeWidth={2.6} />
      </span>
      {!compact && (
        <span className="text-[15px] font-semibold tracking-tight text-white">
          Repo<span className="text-slate-300">Pulse</span>
        </span>
      )}
    </Link>
  );
}
