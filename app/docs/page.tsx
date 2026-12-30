import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { DOC_SECTIONS, DOCS } from "@/lib/docs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Documentation",
  description:
    "RepoPulse documentation: quick start, components, themes, GitHub App setup, traffic accuracy, privacy, self-hosting and troubleshooting.",
};

export default function DocsOverviewPage() {
  return (
    <div>
      <div className="mb-8">
        <Badge variant="default" className="mb-4">
          <BookOpen className="size-3" />
          Documentation
        </Badge>
        <h1 className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
          RepoPulse docs
        </h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-slate-400">
          Everything you need to embed cards, connect the GitHub App, understand the accuracy of
          traffic numbers, and deploy or self-host the whole platform. Start with the quick start if
          you just want a card in your README.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/docs/quick-start">
              Quick start
              <ArrowRight className="size-4" />
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/generator">Open the generator</Link>
          </Button>
        </div>
      </div>

      <div className="space-y-10">
        {DOC_SECTIONS.map((section) => (
          <section key={section}>
            <h2 className="text-xs font-semibold tracking-[0.16em] text-slate-400 uppercase">
              {section}
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {DOCS.filter((doc) => doc.section === section).map((doc) => (
                <Link
                  key={doc.slug}
                  href={`/docs/${doc.slug}`}
                  className="card-surface group rounded-xl p-4 transition-all hover:-translate-y-0.5 hover:border-white/25"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white">{doc.title}</h3>
                    <ArrowRight className="size-3.5 text-slate-600 transition-all group-hover:translate-x-0.5 group-hover:text-[#8bb8ff]" />
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{doc.description}</p>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
