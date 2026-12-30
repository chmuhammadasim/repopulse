import type { Metadata } from "next";
import { Navbar } from "@/components/site/navbar";
import { Footer } from "@/components/site/footer";
import { ComponentGenerator } from "@/components/generator/component-generator";
import { getDashboardUser } from "@/lib/api-auth";
import { getDb, isDatabaseConfigured } from "@/lib/db";
import { getRequestBaseUrl } from "@/lib/url";
import { resolveThemeId, THEME_IDS } from "@/lib/themes";
import { COMPONENTS } from "@/lib/components-registry";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "README component generator",
  description:
    "Generate embeddable GitHub analytics SVG cards for your README with a live preview, theme controls and copy-ready Markdown or HTML.",
};

export default async function GeneratorPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const baseUrl = await getRequestBaseUrl();

  let defaultTheme: string | null =
    typeof params.theme === "string" && THEME_IDS.includes(params.theme) ? params.theme : null;
  const initialComponent =
    typeof params.component === "string" && COMPONENTS.some((item) => item.id === params.component)
      ? params.component
      : "overall-stats";

  if (!defaultTheme && isDatabaseConfigured()) {
    try {
      const user = await getDashboardUser();
      if (user) {
        const preference = await getDb().themePreference.findUnique({
          where: { userId: user.userId },
          select: { theme: true },
        });
        if (preference) defaultTheme = resolveThemeId(preference.theme);
      }
    } catch {
      // Preferences are optional; fall back to the default theme.
    }
  }

  return (
    <>
      <Navbar />
      <main className="relative overflow-x-clip pt-28 pb-20 sm:pt-32">
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="bg-grid mask-radial-top absolute inset-0 opacity-50" />
          <div className="orb top-[-6rem] left-[10%] h-80 w-80 bg-[#2563eb]/30" />
          <div className="orb top-[4rem] right-[5%] h-72 w-72 bg-[#7c3aed]/25" />
        </div>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.18em] text-[#8bb8ff] uppercase">
              Component generator
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
              Build your README card.
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-400">
              Configure any of the 20 components, preview the real SVG endpoint live and copy
              Markdown, HTML or the direct image URL. No login required to embed.
            </p>
          </div>
          <div className="mt-8">
            <ComponentGenerator
              baseUrl={baseUrl}
              defaultUsername={
                typeof params.username === "string" && params.username.trim()
                  ? params.username.trim()
                  : "sindresorhus"
              }
              initialTheme={defaultTheme ?? undefined}
              initialComponent={initialComponent}
            />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
