"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GitHubIcon } from "@/components/site/github-icon";
import { Logo } from "@/components/site/logo";
import { GITHUB_REPO_URL } from "@/lib/constants";

const links = [
  { href: "/#generator", label: "Generator" },
  { href: "/#components", label: "Components" },
  { href: "/#themes", label: "Themes" },
  { href: "/docs", label: "Docs" },
  { href: "/#connect", label: "GitHub App" },
];

export function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className="border-b border-white/[0.07] bg-[#05070d]/72 backdrop-blur-xl supports-[backdrop-filter]:bg-[#05070d]/60">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Logo />
          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-lg px-3 py-2 text-[13px] font-medium text-slate-300 transition-colors hover:bg-white/[0.05] hover:text-white"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer noopener"
              aria-label="RepoPulse on GitHub"
              className="hidden size-9 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white sm:inline-flex"
            >
              <GitHubIcon className="size-[18px]" />
            </Link>
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link href="/dashboard">Dashboard</Link>
            </Button>
            <Button asChild size="sm" className="hidden sm:inline-flex">
              <Link href="/signin">
                Sign in
                <ArrowUpRight className="size-3.5" />
              </Link>
            </Button>
            <button
              type="button"
              className="inline-flex size-9 items-center justify-center rounded-lg border border-white/10 text-slate-200 transition-colors hover:bg-white/[0.06] lg:hidden"
              aria-label={open ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
        {open && (
          <div className="border-t border-white/[0.07] bg-[#060912]/95 px-4 py-4 backdrop-blur-xl lg:hidden">
            <nav aria-label="Mobile" className="flex flex-col gap-1">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.06]"
                >
                  {link.label}
                </Link>
              ))}
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-4">
                <Button asChild variant="secondary" size="sm" onClick={() => setOpen(false)}>
                  <Link href="/dashboard">Dashboard</Link>
                </Button>
                <Button asChild size="sm" onClick={() => setOpen(false)}>
                  <Link href="/signin">Sign in</Link>
                </Button>
              </div>
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
