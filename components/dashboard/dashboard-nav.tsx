"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Blocks, Building2, LayoutDashboard, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/organizations", label: "Organizations", icon: Building2, exact: false },
  { href: "/dashboard/components", label: "Components", icon: Blocks, exact: false },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, exact: false },
];

export function DashboardNav({
  orientation = "vertical",
}: {
  orientation?: "vertical" | "horizontal";
}) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Dashboard"
      className={cn(
        orientation === "vertical"
          ? "flex flex-col gap-1"
          : "scrollbar-slim flex gap-1 overflow-x-auto",
      )}
    >
      {items.map((item) => {
        const active =
          item.href === "/dashboard"
            ? pathname === "/dashboard" || pathname.startsWith("/dashboard/repositories")
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
              active
                ? "bg-[#6ea8ff]/12 text-[#b8d3ff]"
                : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100",
            )}
          >
            <item.icon className="size-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
