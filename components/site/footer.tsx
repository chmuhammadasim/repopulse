import Link from "next/link";
import { Logo } from "@/components/site/logo";
import { GitHubIcon } from "@/components/site/github-icon";
import { GITHUB_REPO_URL } from "@/lib/constants";

const columns = [
  {
    title: "Product",
    links: [
      { href: "/#generator", label: "Component generator" },
      { href: "/#components", label: "Component gallery" },
      { href: "/#themes", label: "Themes" },
      { href: "/dashboard", label: "Analytics dashboard" },
    ],
  },
  {
    title: "Documentation",
    links: [
      { href: "/docs/quick-start", label: "Quick start" },
      { href: "/docs/components", label: "Components & endpoints" },
      { href: "/docs/themes", label: "Theme customization" },
      { href: "/docs/github-app", label: "GitHub App setup" },
      { href: "/docs/self-hosting", label: "Self-hosting & Vercel" },
    ],
  },
  {
    title: "Open source",
    links: [
      { href: GITHUB_REPO_URL, label: "GitHub repository", external: true },
      { href: "/docs/contributing", label: "Contributing guide" },
      { href: "/docs/privacy", label: "Privacy & data" },
      { href: "/api/health", label: "Service health", external: true },
    ],
  },
];

export function Footer() {
  return (
    <footer className="relative border-t border-white/[0.07] bg-[#04060b]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_2fr]">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              Turn your GitHub repository traffic into beautiful, embeddable README components.
              Public stats work instantly; lifetime traffic history unlocks when you connect the
              read-only GitHub App.
            </p>
            <div className="mt-5 flex items-center gap-3">
              <Link
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-white/20 hover:bg-white/[0.08]"
              >
                <GitHubIcon className="size-4" />
                Star on GitHub
              </Link>
              <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                MIT License
              </span>
            </div>
          </div>
          <div className="grid gap-8 sm:grid-cols-3">
            {columns.map((column) => (
              <div key={column.title}>
                <h3 className="text-xs font-semibold tracking-[0.14em] text-slate-400 uppercase">
                  {column.title}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      {"external" in link && link.external ? (
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="text-sm text-slate-400 transition-colors hover:text-white"
                        >
                          {link.label}
                        </a>
                      ) : (
                        <Link
                          href={link.href}
                          className="text-sm text-slate-400 transition-colors hover:text-white"
                        >
                          {link.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-12 flex flex-col gap-3 border-t border-white/[0.07] pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} RepoPulse contributors. Open source under the MIT License.
          </p>
          <p>Not affiliated with GitHub, Inc. · Built with Next.js, Prisma and PostgreSQL.</p>
        </div>
      </div>
    </footer>
  );
}
