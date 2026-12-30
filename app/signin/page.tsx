import type { Metadata } from "next";
import Link from "next/link";
import { Check, LockKeyhole, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/site/navbar";
import { Footer } from "@/components/site/footer";
import { GitHubIcon } from "@/components/site/github-icon";
import { Button } from "@/components/ui/button";
import { signInWithGitHub } from "@/app/actions/auth";
import { isAuthConfigured, isDatabaseConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in",
  description:
    "Sign in with GitHub to manage RepoPulse analytics installations and repository traffic.",
};

function safeCallback(value: string | string[] | undefined): string {
  const raw = typeof value === "string" ? value : "/dashboard";
  return raw.startsWith("/") && !raw.startsWith("//") ? raw : "/dashboard";
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const callbackUrl = safeCallback(params.callbackUrl);
  const configured = isAuthConfigured() && isDatabaseConfigured();
  const hasError = typeof params.error === "string" && params.error.length > 0;

  return (
    <>
      <Navbar />
      <main className="relative flex min-h-screen flex-col justify-center overflow-hidden px-4 pt-28 pb-16 sm:px-6">
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="bg-grid mask-radial-top absolute inset-0 opacity-45" />
          <div className="orb top-[10%] left-[15%] h-80 w-80 bg-[#2563eb]/30" />
          <div className="orb right-[10%] bottom-[5%] h-80 w-80 bg-[#7c3aed]/25" />
        </div>

        <div className="mx-auto w-full max-w-md">
          <div className="glass-strong ring-glow rounded-2xl p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-[#0d1117] text-white ring-1 ring-white/15">
                <GitHubIcon className="size-6" />
              </span>
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-white">
                  {configured ? "Sign in to RepoPulse" : "Connected mode needs configuration"}
                </h1>
                <p className="text-xs text-slate-400">
                  {configured
                    ? "Use your GitHub account to continue."
                    : "Add OAuth and database credentials to enable sign-in."}
                </p>
              </div>
            </div>

            {hasError && (
              <div className="mt-5 rounded-xl border border-red-400/25 bg-red-400/[0.08] p-3 text-xs leading-relaxed text-red-200">
                GitHub sign-in did not complete. Check the OAuth App callback URL and try again.
              </div>
            )}

            {configured ? (
              <>
                <form action={signInWithGitHub} className="mt-6">
                  <input type="hidden" name="callbackUrl" value={callbackUrl} />
                  <Button type="submit" size="lg" className="w-full">
                    <GitHubIcon className="size-4" />
                    Continue with GitHub
                  </Button>
                </form>
                <div className="mt-5 space-y-2.5 rounded-xl border border-white/10 bg-black/20 p-4">
                  {[
                    "Used for dashboard access and linking GitHub App installations.",
                    "Requests read:user and user:email scopes only — no repository code access.",
                    "Your GitHub OAuth token stays inside the encrypted session cookie.",
                  ].map((item) => (
                    <p
                      key={item}
                      className="flex items-start gap-2 text-xs leading-relaxed text-slate-400"
                    >
                      <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-400" />
                      {item}
                    </p>
                  ))}
                </div>
                <p className="mt-4 text-center text-xs text-slate-500">
                  Just want a README card?{" "}
                  <Link
                    href="/generator"
                    className="text-[#8bb8ff] underline-offset-2 hover:underline"
                  >
                    Use the generator without signing in
                  </Link>
                  .
                </p>
              </>
            ) : (
              <>
                <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3.5 text-xs leading-relaxed text-slate-300">
                  <LockKeyhole className="mt-0.5 size-3.5 shrink-0 text-amber-300" />
                  <div>
                    Missing configuration:{" "}
                    {[
                      !isDatabaseConfigured() ? "DATABASE_URL" : null,
                      !process.env.AUTH_SECRET?.trim() ? "AUTH_SECRET" : null,
                      !process.env.GITHUB_CLIENT_ID?.trim() ? "GITHUB_CLIENT_ID" : null,
                      !process.env.GITHUB_CLIENT_SECRET?.trim() ? "GITHUB_CLIENT_SECRET" : null,
                    ]
                      .filter(Boolean)
                      .map((name) => (
                        <code key={name} className="mr-1.5 font-mono text-slate-200">
                          {name}
                        </code>
                      ))}
                  </div>
                </div>
                <div className="mt-5 flex flex-col gap-2.5">
                  <Button asChild>
                    <Link href="/docs/self-hosting">Self-hosting guide</Link>
                  </Button>
                  <Button asChild variant="secondary">
                    <Link href="/docs/github-app">GitHub App &amp; OAuth setup</Link>
                  </Button>
                  <Button asChild variant="ghost">
                    <Link href="/generator">Open the generator instead</Link>
                  </Button>
                </div>
              </>
            )}
          </div>

          <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500">
            <ShieldCheck className="size-3.5 text-emerald-400" />
            Read-only GitHub App permissions. Disconnect or delete your data at any time.
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
