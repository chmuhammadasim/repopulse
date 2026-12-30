import Link from "next/link";
import { Navbar } from "@/components/site/navbar";
import { Footer } from "@/components/site/footer";
import { DocsSidebar } from "@/components/docs/docs-sidebar";
import { DOCS } from "@/lib/docs-meta";

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <div className="relative min-h-screen pt-16">
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[28rem]">
          <div className="bg-grid mask-fade-b absolute inset-0 opacity-30" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.12),transparent_60%)]" />
        </div>
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="mb-8 rounded-2xl border border-white/10 bg-white/[0.02] p-4 lg:hidden">
            <div className="scrollbar-slim flex gap-2 overflow-x-auto pb-1">
              <DocsMobileNav />
            </div>
          </div>
          <div className="grid gap-10 lg:grid-cols-[230px_minmax(0,1fr)]">
            <aside className="hidden lg:block">
              <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2 pb-8">
                <DocsSidebar />
              </div>
            </aside>
            <main className="min-w-0 max-w-3xl">{children}</main>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
}

function DocsMobileNav() {
  return (
    <>
      <Link
        href="/docs"
        className="shrink-0 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200"
      >
        Overview
      </Link>
      {DOCS.map((doc) => (
        <Link
          key={doc.slug}
          href={`/docs/${doc.slug}`}
          className="shrink-0 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          {doc.title}
        </Link>
      ))}
    </>
  );
}
