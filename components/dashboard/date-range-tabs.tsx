import Link from "next/link";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
  { value: 365, label: "1 year" },
];

export function DateRangeTabs({
  days,
  basePath,
  extraQuery,
}: {
  days: number;
  basePath: string;
  extraQuery?: Record<string, string | undefined>;
}) {
  const buildHref = (value: number) => {
    const params = new URLSearchParams();
    if (extraQuery) {
      for (const [key, val] of Object.entries(extraQuery)) {
        if (val !== undefined && val !== "") params.set(key, val);
      }
    }
    params.set("days", String(value));
    return `${basePath}?${params.toString()}`;
  };
  return (
    <div
      role="group"
      aria-label="Date range"
      className="inline-flex items-center rounded-xl border border-white/10 bg-black/25 p-1"
    >
      {OPTIONS.map((option) => {
        const active = days === option.value;
        return (
          <Link
            key={option.value}
            href={buildHref(option.value)}
            aria-current={active ? "true" : undefined}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              active
                ? "bg-white/[0.1] text-white shadow-sm"
                : "text-slate-400 hover:text-slate-100",
            )}
          >
            {option.label}
          </Link>
        );
      })}
    </div>
  );
}
