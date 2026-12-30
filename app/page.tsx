import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { Navbar } from "@/components/site/navbar";
import { Footer } from "@/components/site/footer";
import { Hero } from "@/components/landing/hero";
import { SectionHeading } from "@/components/landing/section-heading";
import { ComponentGenerator } from "@/components/generator/component-generator";
import { ComponentGallery } from "@/components/landing/component-gallery";
import { ThemeGallery } from "@/components/landing/theme-gallery";
import { Comparison } from "@/components/landing/comparison";
import { HowItWorks } from "@/components/landing/how-it-works";
import { ConnectSection } from "@/components/landing/connect-section";
import { DocsPreview } from "@/components/landing/docs-preview";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { getInstallUrl } from "@/lib/github/app";
import { getRequestBaseUrl } from "@/lib/url";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const baseUrl = await getRequestBaseUrl();
  const installUrl = getInstallUrl();

  return (
    <>
      <Navbar />
      <main className="overflow-x-clip">
        <Hero baseUrl={baseUrl} />

        <section id="generator" className="relative scroll-mt-24 py-16 sm:py-24">
          <div className="pointer-events-none absolute inset-0 -z-10">
            <div className="bg-grid mask-fade-b absolute inset-0 opacity-35" />
            <div className="orb top-1/3 left-1/2 h-[24rem] w-[24rem] -translate-x-1/2 bg-[#4f46e5]/20" />
          </div>
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="README component generator"
              title="Design it live. Copy the Markdown. Done."
              description="The preview below is the real SVG endpoint — not a mockup. Enter a GitHub username, choose a component, tune the theme and copy Markdown, HTML or the direct SVG URL."
            />
            <div className="mt-10 sm:mt-12">
              <ComponentGenerator baseUrl={baseUrl} defaultUsername="sindresorhus" />
            </div>
          </div>
        </section>

        <ComponentGallery baseUrl={baseUrl} />
        <ThemeGallery baseUrl={baseUrl} />
        <Comparison />
        <HowItWorks />
        <ConnectSection installUrl={installUrl} />
        <DocsPreview />

        {/* Final CTA */}
        <section className="relative py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <Reveal>
              <div className="relative overflow-hidden rounded-3xl border border-white/12 bg-gradient-to-br from-[#0c1730] via-[#0a1020] to-[#140f2b] px-6 py-12 text-center shadow-[0_40px_120px_-50px_rgba(96,120,255,0.7)] sm:px-12 sm:py-16">
                <div className="bg-grid pointer-events-none absolute inset-0 opacity-40" />
                <div className="pointer-events-none absolute -top-20 left-1/2 h-64 w-[36rem] -translate-x-1/2 rounded-full bg-[#6ea8ff]/20 blur-3xl" />
                <div className="relative">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 text-[11px] font-medium text-slate-300">
                    <Sparkles className="size-3.5 text-[#8bb8ff]" />
                    Free and open source · MIT
                  </span>
                  <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-semibold tracking-[-0.03em] text-balance text-white sm:text-4xl">
                    Ready to see who&apos;s finding your code?
                  </h2>
                  <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-slate-300">
                    Start with a public stats card in guest mode — no account, no token. Connect the
                    read-only GitHub App whenever you want lifetime repository traffic.
                  </p>
                  <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                    <Button asChild size="lg">
                      <Link href="#generator">
                        Generate your component
                        <ArrowRight className="size-4" />
                      </Link>
                    </Button>
                    <Button asChild size="lg" variant="secondary">
                      <Link href={installUrl ?? "/docs/github-app"}>Connect GitHub App</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
