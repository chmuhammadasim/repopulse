export interface DocMeta {
  slug: string;
  title: string;
  description: string;
  section: string;
  order: number;
}

export const DOCS: DocMeta[] = [
  {
    slug: "quick-start",
    title: "Quick start",
    description: "Generate your first README component in under a minute — no account required.",
    section: "Getting started",
    order: 1,
  },
  {
    slug: "components",
    title: "Components & endpoints",
    description: "All 20 embeddable components, their endpoints and every query parameter.",
    section: "Getting started",
    order: 2,
  },
  {
    slug: "themes",
    title: "Themes & customization",
    description:
      "Built-in themes, custom colors, layouts, locales, number formatting and animation.",
    section: "Reference",
    order: 3,
  },
  {
    slug: "api",
    title: "API reference",
    description: "Public SVG endpoints, authenticated APIs, caching, ETags and error handling.",
    section: "Reference",
    order: 4,
  },
  {
    slug: "github-app",
    title: "GitHub App setup",
    description:
      "Create the read-only GitHub App, understand each permission and link installations.",
    section: "Connected analytics",
    order: 5,
  },
  {
    slug: "connected-analytics",
    title: "Traffic collection & accuracy",
    description: "How rolling 14-day data becomes lifetime history — and what the numbers mean.",
    section: "Connected analytics",
    order: 6,
  },
  {
    slug: "dashboard",
    title: "Analytics dashboard",
    description:
      "Overview metrics, charts, top repositories, sync health, CSV export and privacy controls.",
    section: "Connected analytics",
    order: 7,
  },
  {
    slug: "privacy",
    title: "Privacy & data controls",
    description:
      "Explicit opt-in, private repositories, disconnect, account deletion and retention.",
    section: "Connected analytics",
    order: 8,
  },
  {
    slug: "self-hosting",
    title: "Self-hosting & deployment",
    description:
      "Local development with Docker, environment variables, Vercel deployment and schedulers.",
    section: "Operations",
    order: 9,
  },
  {
    slug: "troubleshooting",
    title: "Troubleshooting",
    description: "Common setup issues, rate limits, GitHub image caching and sync failures.",
    section: "Operations",
    order: 10,
  },
  {
    slug: "contributing",
    title: "Contributing",
    description: "Architecture overview, development workflow, tests and pull request guidelines.",
    section: "Operations",
    order: 11,
  },
];

export const DOC_SECTIONS = ["Getting started", "Reference", "Connected analytics", "Operations"];

export function getDocMeta(slug: string): DocMeta | undefined {
  return DOCS.find((doc) => doc.slug === slug);
}
