import Link from "next/link";
import { ArrowRight, Copy, MousePointerClick, Plug, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { SectionHeading } from "@/components/landing/section-heading";

const steps = [
  {
    icon: MousePointerClick,
    title: "Pick a component and theme",
    body: "Enter your GitHub username, choose one of 20 components, tune colors and layout, and watch the real SVG update live.",
    code: "/api/stats?username=you&theme=github-dark",
  },
  {
    icon: Copy,
    title: "Copy the Markdown",
    body: "No tokens, keys or credentials ever appear in the URL. Only your username, repository name and visual settings do.",
    code: "[![RepoPulse](https://…/api/stats?username=you)]",
  },
  {
    icon: Terminal,
    title: "Paste it into your README",
    body: "GitHub proxies the SVG through Camo and renders the card anywhere Markdown images work — profile README, repo README or docs.",
    code: "## My GitHub Analytics\n![RepoPulse](…)",
  },
  {
    icon: Plug,
    title: "Connect for real traffic",
    body: "Install the read-only GitHub App once, run a sync, and opt in the public repositories whose traffic you want to display.",
    code: "npm run sync  # or scheduled endpoint",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="How it works"
          title="From blank README to live analytics in four steps."
          description="Collection and rendering are deliberately separate: README image requests only read fast cached snapshots, while a scheduled collector talks to GitHub with least-privilege credentials."
        />
        <div className="mt-12 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {steps.map((step, index) => (
            <Reveal key={step.title} delay={index * 0.06}>
              <div className="card-surface relative flex h-full flex-col rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex size-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-[#9ec2ff]">
                    <step.icon className="size-4" />
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">0{index + 1}</span>
                </div>
                <h3 className="mt-4 text-sm font-semibold text-white">{step.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-400">{step.body}</p>
                <pre className="mt-4 overflow-x-auto rounded-lg border border-white/[0.07] bg-black/35 px-3 py-2.5 font-mono text-[10.5px] leading-relaxed text-slate-400">
                  {step.code}
                </pre>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal className="mt-8 flex justify-center">
          <Button asChild variant="outline">
            <Link href="/docs/quick-start">
              Full quick-start guide
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </Reveal>
      </div>
    </section>
  );
}
