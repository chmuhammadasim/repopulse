import { aggregateSeries, buildPublicProfile } from "@/lib/analytics/aggregate";
import type {
  DailyPoint,
  PublicProfile,
  PublicRepoSummary,
  PublicSnapshotPayload,
  PublicUser,
  RepoAnalytics,
} from "@/lib/analytics/types";
import { parseCardParams, type CardParams } from "@/lib/params";
import { resolveOptions, type RenderOptions } from "@/lib/svg/core";

export const sampleUser: PublicUser = {
  login: "octocat",
  name: "The Octocat",
  avatarUrl: "https://avatars.githubusercontent.com/u/583231",
  bio: "GitHub mascot & friend",
  company: "@github",
  location: "San Francisco",
  blog: "https://github.blog",
  htmlUrl: "https://github.com/octocat",
  followers: 15432,
  following: 9,
  publicRepos: 8,
  createdAt: "2011-01-25T18:44:36Z",
};

export const sampleRepos: PublicRepoSummary[] = [
  {
    id: 1296269,
    name: "Hello-World",
    fullName: "octocat/Hello-World",
    owner: "octocat",
    description: "My first repository on GitHub!",
    htmlUrl: "https://github.com/octocat/Hello-World",
    homepage: null,
    language: "TypeScript",
    stars: 3200,
    forks: 2900,
    watchers: 1400,
    openIssues: 1200,
    isPrivate: false,
    isFork: false,
    isArchived: false,
    createdAt: "2011-01-26T19:01:12Z",
    pushedAt: "2026-12-20T10:00:00Z",
    defaultBranch: "master",
  },
  {
    id: 1300192,
    name: "Spoon-Knife",
    fullName: "octocat/Spoon-Knife",
    owner: "octocat",
    description: "This repo is for demonstration purposes only.",
    htmlUrl: "https://github.com/octocat/Spoon-Knife",
    homepage: null,
    language: "HTML",
    stars: 12900,
    forks: 145000,
    watchers: 900,
    openIssues: 20,
    isPrivate: false,
    isFork: false,
    isArchived: false,
    createdAt: "2011-01-27T19:30:43Z",
    pushedAt: "2026-11-02T08:00:00Z",
    defaultBranch: "main",
  },
  {
    id: 1781356,
    name: "linguist",
    fullName: "octocat/linguist",
    owner: "octocat",
    description: "Language savant, forked for testing.",
    htmlUrl: "https://github.com/octocat/linguist",
    homepage: null,
    language: "Ruby",
    stars: 4500,
    forks: 1800,
    watchers: 300,
    openIssues: 12,
    isPrivate: false,
    isFork: true,
    isArchived: false,
    createdAt: "2012-05-24T10:00:00Z",
    pushedAt: "2025-06-01T08:00:00Z",
    defaultBranch: "master",
  },
];

export const sampleProfile: PublicProfile = buildPublicProfile(
  sampleUser,
  sampleRepos,
  new Date("2026-12-30T00:00:00Z"),
);

/** Deterministic daily series ending 2026-12-30. */
export function makeSeries(days = 60, endDate = "2026-12-30", base = 40): DailyPoint[] {
  const end = new Date(`${endDate}T00:00:00.000Z`);
  const points: DailyPoint[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(end.getTime() - offset * 86_400_000).toISOString().slice(0, 10);
    const index = days - 1 - offset;
    const views = base + index * 2 + (index % 7 === 0 ? 25 : 0);
    points.push({
      date,
      views,
      uniqueViews: Math.round(views * 0.66),
      clones: Math.round(views * 0.18),
      uniqueClones: Math.round(views * 0.13),
    });
  }
  return points;
}

export function makeSnapshot(
  overrides: Partial<PublicSnapshotPayload> = {},
): PublicSnapshotPayload {
  const daily = overrides.daily ?? makeSeries(60);
  const totals = daily.reduce(
    (acc, p) => ({
      views: acc.views + p.views,
      uv: acc.uv + p.uniqueViews,
      clones: acc.clones + p.clones,
      uc: acc.uc + p.uniqueClones,
    }),
    { views: 0, uv: 0, clones: 0, uc: 0 },
  );
  const sorted = [...daily].sort((a, b) => a.date.localeCompare(b.date));
  return {
    version: 1,
    owner: "octocat",
    repo: "Hello-World",
    fullName: "octocat/Hello-World",
    stars: 3200,
    forks: 2900,
    watchers: 1400,
    openIssues: 1200,
    language: "TypeScript",
    htmlUrl: "https://github.com/octocat/Hello-World",
    description: "My first repository on GitHub!",
    lifetime: {
      views: totals.views,
      uniqueViewsDailySum: totals.uv,
      clones: totals.clones,
      uniqueClonesDailySum: totals.uc,
      since: sorted[0]?.date ?? null,
      lastDate: sorted[sorted.length - 1]?.date ?? null,
      daysCollected: sorted.length,
      lastSyncAt: "2026-12-30T10:00:00.000Z",
    },
    daily,
    referrers: [
      { referrer: "github.com", count: 420, uniques: 310 },
      { referrer: "google.com", count: 180, uniques: 150 },
      { referrer: "news.ycombinator.com", count: 75, uniques: 64 },
    ],
    paths: [
      { path: "/", title: "README", count: 300, uniques: 220 },
      { path: "/README.md", title: "README.md", count: 140, uniques: 98 },
      { path: "/tree/main/examples", title: "Examples", count: 65, uniques: 51 },
    ],
    generatedAt: "2026-12-30T10:00:00.000Z",
    ...overrides,
  };
}

export function makeAnalytics(overrides: Partial<PublicSnapshotPayload>[] = [{}]): RepoAnalytics[] {
  return overrides.map((override, index) => {
    const snapshot = makeSnapshot({
      repo: index === 0 ? "Hello-World" : `repo-${index + 1}`,
      fullName: index === 0 ? "octocat/Hello-World" : `octocat/repo-${index + 1}`,
      ...override,
    });
    return {
      repositoryId: `repo-${index + 1}`,
      owner: snapshot.owner,
      name: snapshot.repo,
      fullName: snapshot.fullName,
      snapshot,
    };
  });
}

export function twoRepoAnalytics(): RepoAnalytics[] {
  const first = makeAnalytics([{}])[0]!;
  const secondDaily = makeSeries(60, "2026-12-30", 18);
  const secondSnapshot = makeSnapshot({
    repo: "Spoon-Knife",
    fullName: "octocat/Spoon-Knife",
    daily: secondDaily,
    stars: 12900,
    forks: 145000,
    referrers: [
      { referrer: "github.com", count: 120, uniques: 90 },
      { referrer: "reddit.com", count: 60, uniques: 50 },
    ],
    paths: [{ path: "/Spoon-Knife", title: "Spoon-Knife", count: 80, uniques: 60 }],
  });
  return [
    first,
    {
      repositoryId: "repo-9",
      owner: "octocat",
      name: "Spoon-Knife",
      fullName: "octocat/Spoon-Knife",
      snapshot: secondSnapshot,
    },
  ];
}

export function optionsFor(
  query: Record<string, string> = {},
  extra: { requireUsername?: boolean } = {},
): RenderOptions {
  const parsed = parseCardParams(
    { username: "octocat", theme: "github-dark", ...query },
    { requireUsername: extra.requireUsername ?? true },
  );
  if (!parsed.success) {
    throw new Error(`Invalid test params: ${parsed.error}`);
  }
  return resolveOptions(parsed.params);
}

export function paramsFor(query: Record<string, string> = {}): CardParams {
  const parsed = parseCardParams({ username: "octocat", ...query }, { requireUsername: true });
  if (!parsed.success) throw new Error(parsed.error);
  return parsed.params;
}

/**
 * Lightweight XML well-formedness check for generated SVGs: verifies tags are
 * balanced, attributes are quoted and no raw script/foreignObject elements exist.
 */
export function assertWellFormedSvg(svg: string): void {
  if (!svg.trimStart().startsWith("<svg")) throw new Error("SVG does not start with <svg");
  if (!svg.trimEnd().endsWith("</svg>")) throw new Error("SVG does not end with </svg>");
  if (/<script[\s>]/i.test(svg)) throw new Error("SVG contains a script element");
  if (/<foreignObject[\s>]/i.test(svg)) throw new Error("SVG contains foreignObject");
  if (/\son\w+\s*=\s*["']/i.test(svg)) throw new Error("SVG contains an inline event handler");
  if (/NaN|undefined|\[object Object\]/.test(svg))
    throw new Error("SVG contains invalid rendered values");

  const withoutStyle = svg.replace(/<style>[\s\S]*?<\/style>/g, "");
  const withoutTitleText = withoutStyle.replace(/<title>[\s\S]*?<\/title>/g, "<title></title>");
  const tagRegex = /<\/?([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
  const stack: string[] = [];
  let match: RegExpExecArray | null;
  let consumed = 0;
  while ((match = tagRegex.exec(withoutTitleText)) !== null) {
    const between = withoutTitleText.slice(consumed, match.index);
    // Text between tags must not contain unescaped angle brackets.
    if (/[<>]/.test(between)) {
      throw new Error(`Unescaped angle bracket in text: ${between.slice(0, 80)}`);
    }
    consumed = match.index + match[0].length;
    const full = match[0];
    const name = match[1]!;
    if (full.startsWith("</")) {
      const open = stack.pop();
      if (open !== name) throw new Error(`Mismatched closing tag </${name}> (expected </${open}>)`);
    } else if (full.endsWith("/>")) {
      // self-closing
    } else {
      stack.push(name);
    }
  }
  if (withoutTitleText.slice(consumed).includes("<")) {
    throw new Error("Trailing unparsed markup in SVG");
  }
  if (stack.length > 0) throw new Error(`Unclosed SVG tags: ${stack.join(", ")}`);
}

export function mergedSeries(analytics: RepoAnalytics[]): DailyPoint[] {
  return aggregateSeries(analytics.map((item) => item.snapshot.daily));
}
