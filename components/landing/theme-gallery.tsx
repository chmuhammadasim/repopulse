import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { THEMES } from "@/lib/themes";
import { Reveal } from "@/components/motion/reveal";
import { SectionHeading } from "@/components/landing/section-heading";

const SHOWCASE_USER = "sindresorhus";

export function ThemeGallery({ baseUrl }: { baseUrl: string }) {
  const base = baseUrl.replace(/\/+$/, "");
  return (
    <section id="themes" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.08),transparent_60%)]" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Theme gallery"
          title="Fifteen themes. Zero CSS."
          description="Switch a single URL parameter. Every theme ships with tuned contrast for titles, text and charts — or override background, title, text and border colors with your own hex values."
        />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {THEMES.map((theme, index) => {
            const badgeUrl = `${base}/api/badge?username=${SHOWCASE_USER}&type=stars&theme=${theme.id}`;
            return (
              <Reveal key={theme.id} delay={Math.min((index % 5) * 0.04, 0.16)}>
                <Link
                  href={`/generator?theme=${theme.id}`}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02] transition-all duration-300 hover:-translate-y-0.5 hover:border-white/25 hover:shadow-2xl hover:shadow-black/50"
                >
                  <div
                    className="relative flex h-[104px] flex-col justify-between p-4"
                    style={{ backgroundColor: theme.background, color: theme.text }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="inline-flex items-center gap-1.5 text-[11px] font-semibold"
                        style={{ color: theme.title }}
                      >
                        <span
                          className="inline-block size-2 rounded-full"
                          style={{ background: theme.gradient[0] }}
                        />
                        GitHub Analytics
                      </span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[9px] font-medium"
                        style={{
                          background: `${theme.title}22`,
                          color: theme.title,
                          border: `1px solid ${theme.border}`,
                        }}
                      >
                        {theme.dark ? "Dark" : "Light"}
                      </span>
                    </div>
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <div className="text-[9px] opacity-70">Sample text</div>
                        <div
                          className="text-xl leading-none font-bold"
                          style={{ color: theme.text }}
                        >
                          Aa Bb 123
                        </div>
                      </div>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={badgeUrl}
                        alt={`Live stars badge in the ${theme.name} theme`}
                        loading="lazy"
                        className="h-[28px] w-auto max-w-[150px]"
                      />
                    </div>
                    <div
                      className="absolute inset-x-0 bottom-0 h-1"
                      style={{
                        background: `linear-gradient(90deg, ${theme.gradient[0]}, ${theme.gradient[1]})`,
                      }}
                    />
                  </div>
                  <div className="flex flex-1 items-center justify-between gap-2 px-4 py-3">
                    <div>
                      <div className="text-[13px] font-semibold text-white">{theme.name}</div>
                      <div className="mt-1.5 flex gap-1.5">
                        {[
                          theme.background,
                          theme.title,
                          theme.text,
                          theme.accent,
                          theme.accent2,
                        ].map((color, colorIndex) => (
                          <span
                            key={`${color}-${colorIndex}`}
                            className="size-3 rounded-full border border-white/15"
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                    </div>
                    <ArrowUpRight className="size-4 text-slate-500 transition-colors group-hover:text-[#8bb8ff]" />
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
        <p className="mt-6 text-center text-xs text-slate-500">
          Swatches show the theme palette and a live stars badge rendered by the API with real
          GitHub data; the large text is a typography specimen. Click any theme to open it in the
          generator.
        </p>
      </div>
    </section>
  );
}
