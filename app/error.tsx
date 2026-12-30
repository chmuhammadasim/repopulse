"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Keep detailed errors out of the UI; log only the error name.
    console.error("Page error:", error.name);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <span className="grid size-12 place-items-center rounded-2xl border border-amber-400/25 bg-amber-400/10 text-amber-300">
        <TriangleAlert className="size-5" />
      </span>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-white">
        Something went wrong
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-400">
        This page hit an unexpected error. No data was changed. Try again, or head back to the home
        page while the service recovers.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button type="button" onClick={reset}>
          <RefreshCw className="size-4" />
          Try again
        </Button>
        <Button asChild variant="secondary">
          <Link href="/">Back home</Link>
        </Button>
      </div>
    </div>
  );
}
