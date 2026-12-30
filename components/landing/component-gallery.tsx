import { COMPONENTS, type ComponentDef } from "@/lib/components-registry";
import { Badge } from "@/components/ui/badge";
import { CopyButton } from "@/components/copy-button";
import { Reveal } from "@/components/motion/reveal";
import { SectionHeading } from "@/components/landing/section-heading";

const SHOWCASE_USER = "sindresorhus";

export function galleryPreviewUrl(baseUrl: string, component: ComponentDef): string {
  const base = baseUrl.replace(/\/+$/, "");
  const params = new URLSearchParams();
  if (component.id === "repo-compare") {
    params.set("username", "octocat");
    params.set("repos", "Hello-World,Spoon-Knife,linguist");
  } else if (component.id === "repo-traffic") {
    params.set("username", "octocat");
    params.set("repo", "Hello-World");
  } else {
    params.set("username", SHOWCASE_USER);
  }
  params.set("theme", "github-dark");
  for (const [key, value] of Object.entries(component.fixedParams ?? {})) {
    params.set(key, value);
  }
  return `${base}${component.endpoint}?${params.toString()}`;
}

export function ComponentGallery({ baseUrl }: { baseUrl: string }) {
  const base = baseUrl.replace(/\/+$/, "");
  return (
    <section id="components" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Component gallery"
          title="Twenty components. One copy-paste."
          description="Every card below is a live SVG response from the API. Public cards render real GitHub data immediately; connected cards show their honest guest state until a repository owner installs the GitHub App and opts in."
        />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {COMPONENTS.map((component, index) => {
            const url = galleryPreviewUrl(baseUrl, component);
            const markdown = `[![RepoPulse](${url})](${base})`;
            const isConnected = component.category === "connected";
            return (
              <Reveal key={component.id} delay={Math.min((index % 3) * 0.05, 0.15)}>
                <article className="card-surface group flex h-full flex-col overflow-hidden rounded-2xl transition-colors hover:border-white/25">
                  <div className="preview-stage bg-dots relative flex h-[250px] items-center justify-center overflow-hidden p-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`Live preview: ${component.name}`}
                      loading="lazy"
                      className="h-auto max-h-[232px] w-auto max-w-full rounded-lg shadow-xl shadow-black/50 transition-transform duration-300 group-hover:scale-[1.015]"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-b from-transparent to-[#0a101c]/80" />
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-sm font-semibold text-white">{component.name}</h3>
                      <Badge variant={isConnected ? "violet" : "success"}>{component.badge}</Badge>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-400">
                      {component.description}
                    </p>
                    <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                      <code className="truncate font-mono text-[10.5px] text-slate-500">
                        {component.endpoint}
                      </code>
                      <CopyButton
                        text={markdown}
                        iconOnly
                        label={`Copy Markdown for ${component.name}`}
                        copiedLabel="Copied"
                        variant="ghost"
                        size="icon-sm"
                      />
                    </div>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
