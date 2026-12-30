import { Check, Minus, X, Database, ShieldCheck, LockKeyhole, Layers } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { SectionHeading } from "@/components/landing/section-heading";

type Support = "yes" | "no" | "partial";

const rows: Array<{ feature: string; guest: Support; connected: Support; typical: Support }> = [
  { feature: "Copy-and-paste README link", guest: "yes", connected: "yes", typical: "yes" },
  {
    feature: "Followers, stars, forks and public repos",
    guest: "yes",
    connected: "yes",
    typical: "yes",
  },
  {
    feature: "Language distribution and top repositories",
    guest: "yes",
    connected: "yes",
    typical: "partial",
  },
  { feature: "Developer Impact Score", guest: "yes", connected: "yes", typical: "no" },
  { feature: "Real repository views and clones", guest: "no", connected: "yes", typical: "no" },
  { feature: "Daily unique visitor counts", guest: "no", connected: "yes", typical: "no" },
  {
    feature: "History kept beyond GitHub's rolling 14 days",
    guest: "no",
    connected: "yes",
    typical: "no",
  },
  { feature: "Referring sites and popular content", guest: "no", connected: "yes", typical: "no" },
  {
    feature: "Traffic graphs, growth and weekly recap",
    guest: "no",
    connected: "yes",
    typical: "no",
  },
  {
    feature: "Public cards without login or deployment",
    guest: "yes",
    connected: "yes",
    typical: "yes",
  },
  {
    feature: "Private repos excluded from public cards",
    guest: "yes",
    connected: "yes",
    typical: "partial",
  },
];

const highlights = [
  {
    icon: Database,
    title: "Lifetime traffic, not 14 days",
    body: "GitHub only shows the last two weeks of traffic. RepoPulse upserts daily data by repository and date, so history accumulates the day you connect — and re-running sync never double counts.",
  },
  {
    icon: ShieldCheck,
    title: "Honest unique metrics",
    body: "GitHub returns aggregate unique counts, not visitor identities. We show exact lifetime views and clones, and clearly label summed daily uniques as “Daily uniques (sum)” — never as deduplicated lifetime people.",
  },
  {
    icon: LockKeyhole,
    title: "Private by default",
    body: "Connected repositories stay private until you explicitly opt them in. Private repos can never be published. Turning analytics off deletes the sanitized snapshot immediately.",
  },
  {
    icon: Layers,
    title: "Guest mode that actually works",
    body: "No GitHub login, no token, no deploy. Public cards use live GitHub data and are cached with ETags so your README stays fast and your API quota stays healthy.",
  },
];

function Cell({ value }: { value: Support }) {
  if (value === "yes") {
    return (
      <span className="inline-flex size-6 items-center justify-center rounded-full bg-emerald-400/12 text-emerald-300">
        <Check className="size-3.5" strokeWidth={2.5} />
      </span>
    );
  }
  if (value === "partial") {
    return (
      <span className="inline-flex size-6 items-center justify-center rounded-full bg-amber-400/10 text-amber-300">
        <Minus className="size-3.5" strokeWidth={2.5} />
      </span>
    );
  }
  return (
    <span className="inline-flex size-6 items-center justify-center rounded-full bg-white/[0.04] text-slate-600">
      <X className="size-3.5" strokeWidth={2.5} />
    </span>
  );
}

export function Comparison() {
  return (
    <section id="compare" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Feature comparison"
          title="Guest mode today. Connected analytics when you're ready."
          description="Public cards are useful on day one. The GitHub App turns RepoPulse into a real analytics platform — without asking for write access or exposing private repositories."
        />

        <Reveal className="mt-12 overflow-hidden rounded-2xl border border-white/10 bg-[#080d18]/80">
          <div className="scrollbar-slim overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.025]">
                  <th className="px-5 py-4 text-xs font-semibold tracking-[0.12em] text-slate-400 uppercase">
                    Capability
                  </th>
                  <th className="px-5 py-4 text-center text-xs font-semibold text-slate-300">
                    Guest mode
                  </th>
                  <th className="bg-[#6ea8ff]/[0.07] px-5 py-4 text-center text-xs font-semibold text-[#b8d3ff]">
                    <span className="inline-flex items-center gap-1.5">
                      Connected mode
                      <span className="rounded-full bg-[#6ea8ff]/20 px-2 py-0.5 text-[10px] font-medium text-[#b8d3ff]">
                        GitHub App
                      </span>
                    </span>
                  </th>
                  <th className="px-5 py-4 text-center text-xs font-semibold text-slate-300">
                    Typical stats cards
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.feature} className="border-b border-white/[0.06] last:border-0">
                    <td className="px-5 py-3.5 text-[13px] text-slate-200">{row.feature}</td>
                    <td className="px-5 py-3.5 text-center">
                      <Cell value={row.guest} />
                    </td>
                    <td className="bg-[#6ea8ff]/[0.045] px-5 py-3.5 text-center">
                      <Cell value={row.connected} />
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <Cell value={row.typical} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Reveal>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {highlights.map((item, index) => (
            <Reveal key={item.title} delay={index * 0.05}>
              <div className="card-surface h-full rounded-2xl p-5">
                <span className="inline-flex size-9 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-[#6ea8ff]/15 to-[#b583ff]/10 text-[#9ec2ff]">
                  <item.icon className="size-4" />
                </span>
                <h3 className="mt-4 text-sm font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-400">{item.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
