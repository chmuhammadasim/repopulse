import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Braces,
  Palette,
  Plug,
  Rocket,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { SectionHeading } from "@/components/landing/section-heading";

const cards = [
  {
    icon: Zap,
    title: "Quick start",
    href: "/docs/quick-start",
    body: "Generate your first card in under a minute, copy the Markdown and paste it into a profile or repository README.",
  },
  {
    icon: Braces,
    title: "Components & API",
    href: "/docs/components",
    body: "Every endpoint, every query parameter, response caching, ETags and error-card behavior documented.",
  },
  {
    icon: Palette,
    title: "Themes & customization",
    href: "/docs/themes",
    body: "15 built-in themes, custom hex colors, layouts, locales, number formatting and animation guidance.",
  },
  {
    icon: Plug,
    title: "GitHub App setup",
    href: "/docs/github-app",
    body: "Create the App, choose read-only permissions, configure the setup callback and webhook, and link installations.",
  },
  {
    icon: BookOpen,
    title: "Privacy & data",
    href: "/docs/privacy",
    body: "Explicit opt-in, private repositories, disconnect, account deletion, data retention and historical limitations.",
  },
  {
    icon: Rocket,
    title: "Deploy & self-host",
    href: "/docs/self-hosting",
    body: "Run locally with Docker, deploy to Vercel with Neon or Supabase, and schedule the collector with GitHub Actions.",
  },
];

export function DocsPreview() {
  return (
    <section id="docs" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Documentation"
          title="Everything you need to ship and self-host."
          description="Written for developers who want to understand the moving parts: GitHub permissions, sync jobs, caching, privacy controls and deployment."
        />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card, index) => (
            <Reveal key={card.href} delay={(index % 3) * 0.05}>
              <Link
                href={card.href}
                className="card-surface group flex h-full flex-col rounded-2xl p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/25"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex size-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-[#9ec2ff]">
                    <card.icon className="size-4" />
                  </span>
                  <ArrowUpRight className="size-4 text-slate-600 transition-colors group-hover:text-[#8bb8ff]" />
                </div>
                <h3 className="mt-4 text-sm font-semibold text-white">{card.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-400">{card.body}</p>
              </Link>
            </Reveal>
          ))}
        </div>
        <Reveal className="mt-8 flex justify-center">
          <Button asChild variant="secondary">
            <Link href="/docs">
              Browse all documentation
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </Reveal>
      </div>
    </section>
  );
}
