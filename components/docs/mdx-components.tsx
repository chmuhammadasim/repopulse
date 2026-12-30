import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Info, Lightbulb, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

type CalloutType = "info" | "tip" | "warning";

export function Callout({
  type = "info",
  title,
  children,
}: {
  type?: CalloutType;
  title?: string;
  children: ReactNode;
}) {
  const config = {
    info: {
      icon: Info,
      classes: "border-[#6ea8ff]/25 bg-[#6ea8ff]/[0.07] text-[#9ec2ff]",
      label: title ?? "Note",
    },
    tip: {
      icon: Lightbulb,
      classes: "border-emerald-400/25 bg-emerald-400/[0.06] text-emerald-300",
      label: title ?? "Tip",
    },
    warning: {
      icon: TriangleAlert,
      classes: "border-amber-400/25 bg-amber-400/[0.06] text-amber-300",
      label: title ?? "Important",
    },
  }[type];
  const Icon = config.icon;
  return (
    <div className={cn("not-prose my-5 rounded-xl border p-4", config.classes)}>
      <div className="flex items-center gap-2 text-xs font-semibold tracking-wide uppercase">
        <Icon className="size-4" />
        {config.label}
      </div>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-slate-300 [&_a]:text-[#8bb8ff] [&_a]:underline [&_code]:text-slate-100 [&_p]:m-0">
        {children}
      </div>
    </div>
  );
}

export function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <div className="not-prose my-4 flex gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[#6ea8ff] to-[#b583ff] font-mono text-xs font-bold text-[#05070d]">
        {n}
      </span>
      <div className="min-w-0">
        <h3 className="!mt-0 !border-0 !p-0 text-sm font-semibold text-white">{title}</h3>
        <div className="mt-1.5 space-y-2 text-[13px] leading-relaxed text-slate-300 [&_a]:text-[#8bb8ff] [&_a]:underline [&_code]:text-slate-100 [&_p]:m-0">
          {children}
        </div>
      </div>
    </div>
  );
}

function MdxLink({ href = "", children, ...props }: ComponentPropsWithoutRef<"a">) {
  const external = /^https?:\/\//.test(href);
  if (external) {
    return (
      <a href={href} target="_blank" rel="noreferrer noopener" {...props}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} {...props}>
      {children}
    </Link>
  );
}

export const mdxComponents = {
  Callout,
  Step,
  a: MdxLink,
};
