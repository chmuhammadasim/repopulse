import Link from "next/link";
import { ArrowRight, BookOpen, Check, LockKeyhole, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/copy-button";
import { Reveal } from "@/components/motion/reveal";

const SHOWCASE_USER = "sindresorhus";

export function Hero({ baseUrl }: { baseUrl: string }) {
  const base = baseUrl.replace(/\/+$/, "");
  const host = base.replace(/^https?:\/\//, "");
  const statsUrl = `${base}/api/stats?username=${SHOWCASE_USER}&theme=github-dark&layout=detailed`;
  const badgeUrl = `${base}/api/badge?username=${SHOWCASE_USER}&type=stars&theme=dracula`;
  const snippet = `![RepoPulse](${base}/api/stats?username=${SHOWCASE_USER}&theme=github-dark)`;

  return (
    <section className="relative overflow-hidden pt-28 pb-16 sm:pt-36 sm:pb-24">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="bg-grid mask-radial-top absolute inset-0 opacity-70" />
        <div className="orb top-[-8rem] left-[-6rem] h-[28rem] w-[28rem] bg-[#2563eb]/45" />
        <div
          className="orb top-[2rem] right-[-8rem] h-[26rem] w-[26rem] bg-[#7c3aed]/40"
          style={{ animationDelay: "-6s" }}
        />
        <div className="absolute inset-x-0 top-0 h-[32rem] bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.16),transparent_60%)]" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[#05070d]" />
      </div>

      <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10 lg:px-8">
        <div className="min-w-0">
          <Reveal>
            <Link
              href="/#connect"
              className="group inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] py-1.5 pr-3.5 pl-1.5 text-xs text-slate-300 backdrop-blur transition-colors hover:border-white/25 hover:text-white"
            >
              <span className="rounded-full bg-gradient-to-r from-[#6ea8ff] to-[#b583ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#05070d]">
                Open source
              </span>
              Guest mode needs no login · real traffic via GitHub App
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Reveal>

          <Reveal delay={0.05}>
            <h1 className="mt-6 text-[2.65rem] leading-[1.04] font-semibold tracking-[-0.04em] text-balance text-white sm:text-6xl lg:text-[4.1rem]">
              Know who&apos;s <span className="text-gradient">discovering your code.</span>
            </h1>
          </Reveal>

          <Reveal delay={0.1}>
            <p className="mt-6 max-w-xl text-[16px] leading-relaxed text-pretty text-slate-300 sm:text-[17px]">
              RepoPulse turns real GitHub repository traffic into beautiful, embeddable README
              components. Copy one link to show public stats instantly — connect the read-only
              GitHub App to keep lifetime views, clones and visitors that GitHub forgets after 14
              days.
            </p>
          </Reveal>

          <Reveal delay={0.15}>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg">
                <Link href="#generator">
                  Generate your card
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/docs/quick-start">
                  <BookOpen className="size-4" />
                  Read the quick start
                </Link>
              </Button>
            </div>
          </Reveal>

          <Reveal delay={0.2}>
            <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-slate-400">
              {[
                "No deployment required",
                "28 embeddable components",
                "15 themes",
                "MIT licensed",
              ].map((item) => (
                <li key={item} className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-emerald-400" />
                  {item}
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={0.25}>
            <div className="mt-8 flex max-w-xl items-center gap-2 rounded-xl border border-white/10 bg-black/35 p-1.5 pl-4 backdrop-blur">
              <span className="hidden font-mono text-xs text-slate-500 sm:inline">README.md</span>
              <code className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-slate-300 sm:border-l sm:border-white/10 sm:pl-3">
                {snippet}
              </code>
              <CopyButton
                text={snippet}
                label="Copy"
                copiedLabel="Copied"
                variant="secondary"
                size="sm"
                className="shrink-0"
              />
            </div>
          </Reveal>
        </div>

        {/* Live preview visual */}
        <Reveal delay={0.12} className="relative min-w-0">
          <div className="pointer-events-none absolute -inset-8 -z-10 rounded-[3rem] bg-[radial-gradient(closest-side,rgba(110,168,255,0.2),transparent)] blur-2xl" />
          <div className="relative mx-auto max-w-xl">
            <div className="glass-strong ring-glow overflow-hidden rounded-2xl p-2 shadow-[0_40px_120px_-40px_rgba(56,104,255,0.55)]">
              <div className="flex items-center gap-3 px-3 py-2">
                <div className="flex gap-1.5">
                  <span className="size-2.5 rounded-full bg-[#ff5f57]/80" />
                  <span className="size-2.5 rounded-full bg-[#febc2e]/80" />
                  <span className="size-2.5 rounded-full bg-[#28c840]/80" />
                </div>
                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-white/[0.07] bg-black/30 px-2.5 py-1">
                  <LockKeyhole className="size-3 shrink-0 text-emerald-400" />
                  <span className="truncate font-mono text-[10.5px] text-slate-400">{host}</span>
                  <span className="truncate font-mono text-[10.5px] text-slate-500">
                    /api/stats?username={SHOWCASE_USER}&amp;layout=detailed
                  </span>
                </div>
              </div>
              <div className="preview-stage bg-dots rounded-xl p-4 sm:p-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={statsUrl}
                  alt={`Live RepoPulse statistics card for ${SHOWCASE_USER}, rendered from real GitHub data`}
                  className="mx-auto h-auto w-full max-w-[600px] rounded-xl shadow-2xl shadow-black/60"
                  width={680}
                  height={400}
                />
              </div>
            </div>

            <div className="glass-strong absolute -bottom-6 -left-2 hidden rounded-xl p-2.5 shadow-2xl shadow-black/60 sm:block lg:-left-10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={badgeUrl}
                alt="Live RepoPulse stars badge for the showcase profile"
                className="h-auto w-[190px]"
                loading="lazy"
              />
            </div>
            <div className="glass-strong absolute -top-4 -right-2 hidden items-center gap-2 rounded-full px-3.5 py-2 text-[11px] font-medium text-slate-200 shadow-xl shadow-black/50 sm:flex lg:-right-6">
              <Sparkles className="size-3.5 text-[#8bb8ff]" />
              Real GitHub data · never fabricated
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
