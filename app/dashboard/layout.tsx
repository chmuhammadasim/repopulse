import { redirect } from "next/navigation";
import Link from "next/link";
import { Database, KeyRound, Server } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/site/logo";
import { getDashboardUser } from "@/lib/api-auth";
import { isAuthConfigured, isDatabaseConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  if (!isDatabaseConfigured() || !isAuthConfigured()) {
    return <SetupRequired />;
  }
  const user = await getDashboardUser();
  if (!user) {
    redirect("/signin?callbackUrl=/dashboard");
  }
  return <DashboardShell user={user}>{children}</DashboardShell>;
}

function SetupRequired() {
  const missing = [
    !isDatabaseConfigured() ? "DATABASE_URL" : null,
    !process.env.AUTH_SECRET?.trim() ? "AUTH_SECRET" : null,
    !process.env.GITHUB_CLIENT_ID?.trim() ? "GITHUB_CLIENT_ID" : null,
    !process.env.GITHUB_CLIENT_SECRET?.trim() ? "GITHUB_CLIENT_SECRET" : null,
  ].filter(Boolean) as string[];

  return (
    <div className="relative flex min-h-screen flex-col">
      <header className="border-b border-white/[0.07] bg-[#05070d]/70">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <Button asChild variant="ghost" size="sm">
            <Link href="/">Back to website</Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
        <div className="card-surface rounded-2xl p-6 sm:p-8">
          <span className="grid size-11 place-items-center rounded-xl border border-white/10 bg-[#6ea8ff]/10 text-[#9ec2ff]">
            <Server className="size-5" />
          </span>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-white">
            Connected mode isn&apos;t set up yet
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            The dashboard, GitHub sign-in and repository traffic analytics need a PostgreSQL
            database and a GitHub OAuth App. Public README cards and the generator work without
            these — only connected features are paused.
          </p>
          {missing.length > 0 && (
            <div className="mt-5 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-amber-300 uppercase">
                <KeyRound className="size-3.5" />
                Missing environment variables
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {missing.map((name) => (
                  <code
                    key={name}
                    className="rounded-md border border-white/10 bg-black/30 px-2 py-1 font-mono text-[11px] text-slate-200"
                  >
                    {name}
                  </code>
                ))}
              </div>
            </div>
          )}
          <div className="mt-6 space-y-3 text-sm text-slate-400">
            <p className="flex items-start gap-2.5">
              <Database className="mt-0.5 size-4 shrink-0 text-[#9ec2ff]" />
              Copy <code className="font-mono text-slate-200">.env.example</code> to{" "}
              <code className="font-mono text-slate-200">.env.local</code>, start PostgreSQL (
              <code className="font-mono text-slate-200">docker compose up -d db</code>) and run{" "}
              <code className="font-mono text-slate-200">npm run db:deploy</code>.
            </p>
            <p>
              Then follow the GitHub OAuth App and GitHub App setup guides to connect repositories
              and start collecting traffic.
            </p>
          </div>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/docs/self-hosting">Self-hosting guide</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/docs/github-app">GitHub App setup</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/generator">Open the generator</Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
