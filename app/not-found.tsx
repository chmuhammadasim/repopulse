import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { Navbar } from "@/components/site/navbar";
import { Footer } from "@/components/site/footer";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <Navbar />
      <main className="relative flex min-h-[80vh] flex-col items-center justify-center px-4 pt-24 pb-16 text-center">
        <div className="bg-grid mask-radial-top pointer-events-none absolute inset-0 -z-10 opacity-50" />
        <span className="grid size-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-[#9ec2ff]">
          <Compass className="size-5" />
        </span>
        <p className="mt-5 font-mono text-xs tracking-[0.2em] text-slate-500 uppercase">404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-white">
          This page drifted out of view.
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">
          The page or documentation entry you requested does not exist. Try the generator, browse
          the docs, or head back to the home page.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link href="/">
              <ArrowLeft className="size-4" />
              Back home
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/docs">Documentation</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/generator">Generator</Link>
          </Button>
        </div>
      </main>
      <Footer />
    </>
  );
}
