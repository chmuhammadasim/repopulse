import Link from "next/link";
import { ArrowUpRight, LogOut } from "lucide-react";
import { Logo } from "@/components/site/logo";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { signOutAction } from "@/app/actions/auth";

export interface ShellUser {
  githubLogin: string | null;
  name: string | null;
  image: string | null;
}

export function DashboardShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const login = user.githubLogin ?? "developer";
  const displayName = user.name ?? login;
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="bg-grid mask-fade-b absolute inset-0 opacity-25" />
        <div className="absolute top-[-10rem] left-1/3 h-96 w-96 rounded-full bg-[#2563eb]/15 blur-[110px]" />
        <div className="absolute right-[-6rem] bottom-0 h-80 w-80 rounded-full bg-[#7c3aed]/12 blur-[110px]" />
      </div>

      <div className="mx-auto flex max-w-[1500px]">
        {/* Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-white/[0.07] bg-[#060a13]/80 px-4 py-5 backdrop-blur-xl lg:flex">
          <div className="px-2">
            <Logo />
          </div>
          <div className="mt-8 flex-1">
            <p className="px-3 pb-2 text-[10px] font-semibold tracking-[0.16em] text-slate-500 uppercase">
              Workspace
            </p>
            <DashboardNav />
            <div className="mt-8 px-3">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                  <span className="size-1.5 rounded-full bg-emerald-400" />
                  Private workspace
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                  Only you can see connected repository analytics here. Public cards show opted-in
                  public repos only.
                </p>
              </div>
            </div>
          </div>
          <div className="border-t border-white/[0.07] pt-4">
            <div className="flex items-center gap-2.5 px-2">
              {user.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.image}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="size-8 rounded-full border border-white/15"
                />
              ) : (
                <span className="grid size-8 place-items-center rounded-full bg-gradient-to-br from-[#6ea8ff] to-[#b583ff] text-[11px] font-bold text-[#05070d]">
                  {initials}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-slate-100">{displayName}</div>
                <div className="truncate font-mono text-[10.5px] text-slate-500">@{login}</div>
              </div>
              <form action={signOutAction}>
                <button
                  type="submit"
                  aria-label="Sign out"
                  title="Sign out"
                  className="grid size-8 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  <LogOut className="size-4" />
                </button>
              </form>
            </div>
            <Link
              href="/"
              className="mt-3 flex items-center justify-between rounded-lg px-2 py-2 text-[11px] text-slate-500 transition-colors hover:bg-white/[0.04] hover:text-slate-200"
            >
              Back to website
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </aside>

        {/* Main */}
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#05070d]/80 backdrop-blur-xl lg:hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <Logo />
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-slate-400">@{login}</span>
                <form action={signOutAction}>
                  <button
                    type="submit"
                    aria-label="Sign out"
                    className="grid size-8 place-items-center rounded-lg border border-white/10 text-slate-300 transition-colors hover:bg-white/[0.06]"
                  >
                    <LogOut className="size-4" />
                  </button>
                </form>
              </div>
            </div>
            <div className="px-3 pb-2">
              <DashboardNav orientation="horizontal" />
            </div>
          </header>
          <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
