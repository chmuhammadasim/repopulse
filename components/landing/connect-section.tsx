import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  Eye,
  GitFork,
  LockKeyhole,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { SectionHeading } from "@/components/landing/section-heading";
import { GitHubIcon } from "@/components/site/github-icon";
import { GITHUB_APP_PERMISSIONS } from "@/lib/constants";

export function ConnectSection({ installUrl }: { installUrl: string | null }) {
  return (
    <section id="connect" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_20%_50%,rgba(37,99,235,0.12),transparent_55%)]" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <SectionHeading
              align="left"
              eyebrow="GitHub App connection"
              title="Traffic data needs the owner's permission. That's how it should be."
              description="GitHub only exposes repository traffic to people with administrative access — no service can honestly read it from just a username. RepoPulse uses a read-only GitHub App so you authorize exactly the repositories you want, once."
            />
            <Reveal delay={0.05}>
              <ul className="mt-7 space-y-3.5">
                {[
                  {
                    icon: ShieldCheck,
                    text: "Read-only permissions: Administration (Read) and Metadata (Read).",
                  },
                  {
                    icon: LockKeyhole,
                    text: "No code access, no write permissions, no ability to push or delete anything.",
                  },
                  {
                    icon: Eye,
                    text: "Selected repositories only. Private repositories can never appear in public cards.",
                  },
                  {
                    icon: TrendingUp,
                    text: "Disconnect at any time — removing the installation deletes stored history immediately.",
                  },
                ].map((item) => (
                  <li
                    key={item.text}
                    className="flex items-start gap-3 text-sm leading-relaxed text-slate-300"
                  >
                    <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#9ec2ff]">
                      <item.icon className="size-3.5" />
                    </span>
                    {item.text}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={0.1}>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                {installUrl ? (
                  <Button asChild size="lg">
                    <a href={installUrl} target="_blank" rel="noreferrer noopener">
                      <GitHubIcon className="size-4" />
                      Connect with GitHub
                      <ArrowUpRight className="size-4" />
                    </a>
                  </Button>
                ) : (
                  <Button asChild size="lg">
                    <Link href="/docs/github-app">
                      <GitHubIcon className="size-4" />
                      GitHub App setup guide
                      <ArrowUpRight className="size-4" />
                    </Link>
                  </Button>
                )}
                <Button asChild size="lg" variant="outline">
                  <Link href="/docs/connected-analytics">How traffic collection works</Link>
                </Button>
              </div>
              {!installUrl && (
                <p className="mt-3 text-xs text-slate-500">
                  Running locally? Add GitHub App credentials to enable the one-click install
                  button.
                </p>
              )}
            </Reveal>
          </div>

          <Reveal delay={0.1}>
            <div className="glass-strong ring-glow mx-auto w-full max-w-md rounded-2xl p-6">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-[#7bdcff] via-[#6d8dff] to-[#b583ff] text-[#05070d]">
                  <GitHubIcon className="size-5" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-white">
                    Install RepoPulse Analytics
                  </div>
                  <div className="text-xs text-slate-400">Permission preview · GitHub App</div>
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-white/10 bg-black/25 p-4">
                <div className="text-[11px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
                  Requested access
                </div>
                <ul className="mt-3 space-y-3">
                  {GITHUB_APP_PERMISSIONS.map((permission) => (
                    <li key={permission.name} className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300">
                        <Check className="size-2.5" strokeWidth={3} />
                      </span>
                      <div>
                        <div className="text-[13px] font-medium text-slate-100">
                          {permission.name}:{" "}
                          <span className="text-emerald-300">{permission.access}</span>
                        </div>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                          {permission.reason}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <div className="text-[11px] text-slate-400">Repository access</div>
                  <div className="mt-1 text-[13px] font-medium text-white">
                    Selected repositories
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <div className="text-[11px] text-slate-400">Code & write access</div>
                  <div className="mt-1 text-[13px] font-medium text-emerald-300">None</div>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#6ea8ff]/20 bg-[#6ea8ff]/[0.07] p-3 text-xs leading-relaxed text-slate-300">
                <LockKeyhole className="mt-0.5 size-3.5 shrink-0 text-[#9ec2ff]" />
                GitHub requires Administration: Read for its traffic endpoints. Tokens are minted on
                demand server-side and never appear in README URLs, logs or the browser.
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2 text-[11px] text-slate-400 sm:grid-cols-4">
                {[
                  { icon: Eye, label: "Views" },
                  { icon: Users, label: "Uniques" },
                  { icon: GitFork, label: "Clones" },
                  { icon: TrendingUp, label: "Referrers" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center gap-1.5 rounded-lg bg-white/[0.03] px-2.5 py-2"
                  >
                    <item.icon className="size-3.5 text-[#9ec2ff]" />
                    {item.label}
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
