"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DOCS, DOC_SECTIONS } from "@/lib/docs-meta";
import { cn } from "@/lib/utils";

export function DocsSidebar() {
  const pathname = usePathname();
  return (
    <nav aria-label="Documentation" className="space-y-6">
      <div>
        <Link
          href="/docs"
          className={cn(
            "block rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
            pathname === "/docs"
              ? "bg-[#6ea8ff]/12 text-[#b8d3ff]"
              : "text-slate-300 hover:bg-white/[0.05] hover:text-white",
          )}
        >
          Overview
        </Link>
      </div>
      {DOC_SECTIONS.map((section) => (
        <div key={section}>
          <h3 className="px-3 text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
            {section}
          </h3>
          <ul className="mt-2 space-y-0.5">
            {DOCS.filter((doc) => doc.section === section).map((doc) => {
              const active = pathname === `/docs/${doc.slug}`;
              return (
                <li key={doc.slug}>
                  <Link
                    href={`/docs/${doc.slug}`}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "block rounded-lg px-3 py-1.5 text-[13px] transition-colors",
                      active
                        ? "bg-[#6ea8ff]/12 font-medium text-[#b8d3ff]"
                        : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100",
                    )}
                  >
                    {doc.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
