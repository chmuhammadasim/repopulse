export type ComponentCategory = "public" | "connected";
export type RepoRequirement = "none" | "optional" | "required" | "repos";

export interface ComponentDef {
  id: string;
  name: string;
  description: string;
  endpoint: string;
  fixedParams?: Record<string, string>;
  category: ComponentCategory;
  requiresRepo: RepoRequirement;
  badge?: string;
}

/**
 * The 28 embeddable components offered by RepoPulse. The generator and the
 * component gallery both read from this single registry.
 */
export const COMPONENTS: ComponentDef[] = [
  {
    id: "overall-stats",
    name: "Overall statistics",
    description: "Public GitHub stats with authorized lifetime traffic when connected.",
    endpoint: "/api/stats",
    category: "public",
    requiresRepo: "none",
    badge: "Guest + connected",
  },
  {
    id: "repo-traffic",
    name: "Repository traffic",
    description:
      "Lifetime views, clones and unique counts for a repository, plus public repo stats.",
    endpoint: "/api/repo",
    category: "connected",
    requiresRepo: "optional",
    badge: "Connected",
  },
  {
    id: "views-badge",
    name: "Repository views badge",
    description: "Compact badge showing lifetime collected repository views.",
    endpoint: "/api/badge",
    fixedParams: { type: "views" },
    category: "connected",
    requiresRepo: "optional",
    badge: "Badge",
  },
  {
    id: "visitors-badge",
    name: "Unique visitor badge",
    description: "Compact badge showing summed daily unique visitors.",
    endpoint: "/api/badge",
    fixedParams: { type: "visitors" },
    category: "connected",
    requiresRepo: "optional",
    badge: "Badge",
  },
  {
    id: "clones-badge",
    name: "Clone badge",
    description: "Compact badge showing lifetime collected clones.",
    endpoint: "/api/badge",
    fixedParams: { type: "clones" },
    category: "connected",
    requiresRepo: "optional",
    badge: "Badge",
  },
  {
    id: "traffic-line",
    name: "Traffic line graph",
    description: "Views and clones over time with a filled line chart.",
    endpoint: "/api/graph",
    fixedParams: { chart: "line" },
    category: "connected",
    requiresRepo: "optional",
    badge: "Chart",
  },
  {
    id: "traffic-bar",
    name: "Traffic bar chart",
    description: "Daily or weekly-bucketed views and clones as grouped bars.",
    endpoint: "/api/graph",
    fixedParams: { chart: "bar" },
    category: "connected",
    requiresRepo: "optional",
    badge: "Chart",
  },
  {
    id: "top-repos",
    name: "Top repositories",
    description: "Ranked repositories by visits, clones, stars or forks.",
    endpoint: "/api/top-repos",
    category: "public",
    requiresRepo: "none",
    badge: "Guest + connected",
  },
  {
    id: "popular-content",
    name: "Popular content",
    description: "Most viewed paths inside connected repositories.",
    endpoint: "/api/popular",
    category: "connected",
    requiresRepo: "optional",
    badge: "Connected",
  },
  {
    id: "referrers",
    name: "Traffic sources",
    description: "Referring websites from GitHub's rolling 14-day traffic window.",
    endpoint: "/api/referrers",
    category: "connected",
    requiresRepo: "optional",
    badge: "Connected",
  },
  {
    id: "repo-compare",
    name: "Repository comparison",
    description: "Compare stars, forks, views or clones across up to six repositories.",
    endpoint: "/api/compare",
    category: "public",
    requiresRepo: "repos",
    badge: "Guest + connected",
  },
  {
    id: "traffic-growth",
    name: "Traffic growth",
    description: "Period-over-period view and clone growth with a sparkline.",
    endpoint: "/api/growth",
    category: "connected",
    requiresRepo: "optional",
    badge: "Connected",
  },
  {
    id: "repo-heatmap",
    name: "Repository heatmap",
    description: "A calendar heatmap for one repo or an intensity grid across repositories.",
    endpoint: "/api/heatmap",
    category: "connected",
    requiresRepo: "optional",
    badge: "Connected",
  },
  {
    id: "languages",
    name: "Language distribution",
    description: "Breakdown of public repositories by language.",
    endpoint: "/api/languages",
    category: "public",
    requiresRepo: "none",
    badge: "Guest",
  },
  {
    id: "stars-forks",
    name: "Stars & forks",
    description: "Total stars and forks across public repositories.",
    endpoint: "/api/stars",
    category: "public",
    requiresRepo: "none",
    badge: "Guest",
  },
  {
    id: "weekly-summary",
    name: "Weekly recap",
    description: "Last 7 days of views, clones and unique counts versus the prior week.",
    endpoint: "/api/weekly",
    category: "connected",
    requiresRepo: "optional",
    badge: "Connected",
  },
  {
    id: "milestone-badge",
    name: "Milestone badge",
    description: "Celebrate 1k, 10k, 100k, 1M or 10M lifetime views.",
    endpoint: "/api/badge",
    fixedParams: { type: "milestone" },
    category: "connected",
    requiresRepo: "optional",
    badge: "Badge",
  },
  {
    id: "impact-card",
    name: "Developer impact card",
    description: "Transparent 0–100 public engagement score with a breakdown.",
    endpoint: "/api/impact",
    category: "public",
    requiresRepo: "none",
    badge: "Guest",
  },
  {
    id: "minimal-profile",
    name: "Minimal profile card",
    description: "A compact developer profile with monogram avatar and key stats.",
    endpoint: "/api/profile",
    category: "public",
    requiresRepo: "none",
    badge: "Guest",
  },
  {
    id: "detailed-analytics",
    name: "Detailed analytics card",
    description: "Full statistics card with languages, top repository and impact score.",
    endpoint: "/api/stats",
    fixedParams: { layout: "detailed" },
    category: "public",
    requiresRepo: "none",
    badge: "Guest + connected",
  },
  {
    id: "trending-card",
    name: "Trending repositories",
    description: "Ranked repositories by recent view momentum with 14-day sparklines.",
    endpoint: "/api/trending",
    category: "public",
    requiresRepo: "none",
    badge: "Guest + connected",
  },
  {
    id: "most-cloned-card",
    name: "Most cloned",
    description: "Repositories ranked by clones, unique cloners and last-30-day share.",
    endpoint: "/api/most-cloned",
    category: "connected",
    requiresRepo: "optional",
    badge: "Connected",
  },
  {
    id: "hidden-gems-card",
    name: "Hidden gems",
    description: "Low-star repositories with outsized traffic from your connected history.",
    endpoint: "/api/hidden-gems",
    category: "connected",
    requiresRepo: "optional",
    badge: "Connected",
  },
  {
    id: "year-review-card",
    name: "Year in review",
    description: "Twelve-month views, clones, best month, streak and top repository.",
    endpoint: "/api/year-review",
    category: "connected",
    requiresRepo: "optional",
    badge: "Connected",
  },
  {
    id: "streak-card",
    name: "Activity streak",
    description: "Current and longest daily traffic streaks with a 14-day activity strip.",
    endpoint: "/api/streak",
    category: "connected",
    requiresRepo: "optional",
    badge: "Connected",
  },
  {
    id: "discovery-card",
    name: "Repository discovery score",
    description: "Transparent 0-100 discovery score with signal breakdown for a repo or profile.",
    endpoint: "/api/discovery",
    category: "public",
    requiresRepo: "optional",
    badge: "Guest",
  },
  {
    id: "qr-card",
    name: "QR code card",
    description: "Scannable profile or repository QR code with custom target URL support.",
    endpoint: "/api/qr",
    category: "public",
    requiresRepo: "none",
    badge: "Utility",
  },
  {
    id: "portfolio-card",
    name: "Portfolio card",
    description: "Recruiter-friendly profile card with top projects, languages and traffic.",
    endpoint: "/api/portfolio",
    category: "public",
    requiresRepo: "none",
    badge: "Guest + connected",
  },
];

export const COMPONENT_MAP: Record<string, ComponentDef> = Object.fromEntries(
  COMPONENTS.map((component) => [component.id, component]),
);

export function getComponent(id: string | undefined | null): ComponentDef {
  return (id && COMPONENT_MAP[id]) || COMPONENTS[0]!;
}

/** Returns the endpoint + fixed params used to build a README URL. */
export function componentEndpoint(component: ComponentDef): {
  path: string;
  fixed: Record<string, string>;
} {
  return { path: component.endpoint, fixed: component.fixedParams ?? {} };
}
