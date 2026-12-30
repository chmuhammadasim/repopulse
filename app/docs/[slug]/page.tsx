import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { DOCS, loadDoc } from "@/lib/docs";
import { mdxComponents } from "@/components/docs/mdx-components";
import { Badge } from "@/components/ui/badge";

export const dynamicParams = false;

export function generateStaticParams() {
  return DOCS.map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const meta = DOCS.find((doc) => doc.slug === slug);
  if (!meta) return { title: "Documentation" };
  return { title: meta.title, description: meta.description };
}

export default async function DocPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = await loadDoc(slug);
  if (!doc) notFound();

  const index = DOCS.findIndex((item) => item.slug === slug);
  const previous = index > 0 ? DOCS[index - 1] : null;
  const next = index >= 0 && index < DOCS.length - 1 ? DOCS[index + 1] : null;

  return (
    <article>
      <header className="mb-8 border-b border-white/[0.07] pb-6">
        <Badge variant="secondary" className="mb-4">
          {doc.meta.section}
        </Badge>
        <h1 className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-[2.15rem]">
          {doc.meta.title}
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-slate-400">
          {doc.meta.description}
        </p>
      </header>

      <div className="docs-prose">
        <MDXRemote
          source={doc.content}
          components={mdxComponents}
          options={{
            mdxOptions: {
              remarkPlugins: [remarkGfm],
              rehypePlugins: [rehypeSlug],
            },
          }}
        />
      </div>

      <nav
        aria-label="Documentation pagination"
        className="mt-14 grid gap-3 border-t border-white/[0.07] pt-6 sm:grid-cols-2"
      >
        {previous ? (
          <Link
            href={`/docs/${previous.slug}`}
            className="card-surface group rounded-xl p-4 transition-colors hover:border-white/25"
          >
            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
              <ArrowLeft className="size-3" /> Previous
            </span>
            <span className="mt-1 block text-sm font-medium text-slate-200 group-hover:text-white">
              {previous.title}
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link
            href={`/docs/${next.slug}`}
            className="card-surface group rounded-xl p-4 text-right transition-colors hover:border-white/25 sm:col-start-2"
          >
            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
              Next <ArrowRight className="size-3" />
            </span>
            <span className="mt-1 block text-sm font-medium text-slate-200 group-hover:text-white">
              {next.title}
            </span>
          </Link>
        )}
      </nav>
    </article>
  );
}
