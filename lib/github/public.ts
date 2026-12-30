import { cached } from "@/lib/cache";
import { githubGraphQL } from "@/lib/github/graphql";
import { githubFetch, githubPaginated, GitHubNotFoundError } from "@/lib/github/rest";
import type { GitHubGraphQLLanguagesResponse, GitHubRepo, GitHubUser } from "@/lib/github/types";
import { languageColor } from "@/lib/languages";
import type {
  LanguageBreakdown,
  LanguageSlice,
  PublicProfile,
  PublicRepoSummary,
  PublicUser,
  RepoAnalytics,
} from "@/lib/analytics/types";
import { buildDemoProfile, buildPublicProfile } from "@/lib/analytics/aggregate";

const PROFILE_TTL_MS = 10 * 60 * 1000;
const REPO_TTL_MS = 10 * 60 * 1000;
const LANGUAGE_TTL_MS = 60 * 60 * 1000;
const MAX_REPO_PAGES = 3;

function publicToken(): string | null {
  const token = process.env.GITHUB_TOKEN;
  return token && token.trim() !== "" ? token.trim() : null;
}

export function mapPublicUser(user: GitHubUser): PublicUser {
  return {
    login: user.login,
    name: user.name ?? null,
    avatarUrl: user.avatar_url,
    bio: user.bio ?? null,
    company: user.company ?? null,
    location: user.location ?? null,
    blog: user.blog ?? null,
    htmlUrl: user.html_url,
    followers: Number(user.followers) || 0,
    following: Number(user.following) || 0,
    publicRepos: Number(user.public_repos) || 0,
    createdAt: user.created_at,
  };
}

export function mapPublicRepo(repo: GitHubRepo): PublicRepoSummary {
  return {
    id: Number(repo.id) || 0,
    name: repo.name,
    fullName: repo.full_name ?? `${repo.owner?.login ?? ""}/${repo.name}`,
    owner: repo.owner?.login ?? repo.full_name?.split("/")[0] ?? "",
    description: repo.description ?? null,
    htmlUrl: repo.html_url,
    homepage: repo.homepage ?? null,
    language: repo.language ?? null,
    stars: Number(repo.stargazers_count) || 0,
    forks: Number(repo.forks_count) || 0,
    // REST list responses expose subscribers via watchers_count only on some
    // endpoints; subscribers_count is the accurate watcher count when present.
    watchers: Number(repo.subscribers_count ?? 0) || 0,
    openIssues: Number(repo.open_issues_count) || 0,
    isPrivate: Boolean(repo.private),
    isFork: Boolean(repo.fork),
    isArchived: Boolean(repo.archived),
    createdAt: repo.created_at,
    pushedAt: repo.pushed_at ?? null,
    defaultBranch: repo.default_branch ?? "main",
  };
}

export async function getPublicUser(username: string): Promise<PublicUser> {
  const login = username.toLowerCase();
  return cached(`gh:user:${login}`, PROFILE_TTL_MS, async () => {
    const user = await githubFetch<GitHubUser>(`/users/${encodeURIComponent(username)}`, {
      token: publicToken(),
      maxRetries: 1,
      maxDelayMs: 1_000,
    });
    return mapPublicUser(user);
  });
}

export async function getPublicUserRepos(username: string): Promise<PublicRepoSummary[]> {
  const login = username.toLowerCase();
  return cached(`gh:repos:${login}`, PROFILE_TTL_MS, async () => {
    const repos = await githubPaginated<GitHubRepo>(
      `/users/${encodeURIComponent(username)}/repos`,
      {
        token: publicToken(),
        maxPages: MAX_REPO_PAGES,
        perPage: 100,
        searchParams: { type: "owner", sort: "updated" },
        maxRetries: 1,
        maxDelayMs: 1_000,
      },
    );
    return repos.map(mapPublicRepo);
  });
}

/** Aggregate public profile + repository stats (cached; real GitHub data only). */
export async function getPublicProfile(username: string): Promise<PublicProfile> {
  const login = username.toLowerCase();
  return cached(`gh:profile:${login}`, PROFILE_TTL_MS, async () => {
    const [user, repos] = await Promise.all([
      getPublicUser(username),
      getPublicUserRepos(username),
    ]);
    return buildPublicProfile(user, repos);
  });
}

/**
 * Resolve a public profile, falling back to the synthetic demo profile only
 * when GitHub reports 404 and every connected snapshot is explicitly demo data.
 */
export async function getPublicProfileWithDemoFallback(
  username: string,
  analytics: RepoAnalytics[],
): Promise<PublicProfile> {
  try {
    return await getPublicProfile(username);
  } catch (error) {
    const demoOnly = analytics.length > 0 && analytics.every((item) => item.snapshot.isDemo);
    if (error instanceof GitHubNotFoundError && demoOnly) {
      return buildDemoProfile(username, analytics);
    }
    throw error;
  }
}

export async function getPublicRepo(owner: string, repo: string): Promise<PublicRepoSummary> {
  const key = `gh:repo:${owner.toLowerCase()}/${repo.toLowerCase()}`;
  return cached(key, REPO_TTL_MS, async () => {
    const data = await githubFetch<GitHubRepo>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      { token: publicToken(), maxRetries: 1, maxDelayMs: 1_000 },
    );
    return mapPublicRepo(data);
  });
}

function buildLanguageSlice(
  name: string,
  value: number,
  total: number,
  index: number,
  color?: string | null,
): LanguageSlice {
  return {
    name,
    value,
    percent: total > 0 ? (value / total) * 100 : 0,
    color: color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : languageColor(name, index),
  };
}

function collapseLanguages(slices: LanguageSlice[], maxItems = 6): LanguageSlice[] {
  const sorted = [...slices].sort((a, b) => b.value - a.value);
  if (sorted.length <= maxItems) return sorted;
  const head = sorted.slice(0, maxItems);
  const rest = sorted.slice(maxItems);
  const otherValue = rest.reduce((sum, item) => sum + item.value, 0);
  const otherPercent = rest.reduce((sum, item) => sum + item.percent, 0);
  return [...head, { name: "Other", value: otherValue, percent: otherPercent, color: "#6e7681" }];
}

/**
 * Language distribution. With GITHUB_TOKEN, GraphQL provides accurate byte
 * counts; otherwise we fall back to counting primary languages per public
 * repository and label the source explicitly.
 */
export async function getLanguageBreakdown(
  username: string,
  profile?: PublicProfile,
): Promise<LanguageBreakdown> {
  const login = username.toLowerCase();
  return cached(`gh:languages:${login}`, LANGUAGE_TTL_MS, async () => {
    const token = publicToken();
    if (token) {
      const fromGraphQL = await fetchLanguageBytesFromGraphQL(username, token);
      if (fromGraphQL && fromGraphQL.length > 0) {
        return { source: "bytes", items: collapseLanguages(fromGraphQL) };
      }
    }
    const resolvedProfile = profile ?? (await getPublicProfile(username));
    const counts = new Map<string, number>();
    for (const repo of resolvedProfile.repos) {
      if (!repo.language || repo.isFork) continue;
      counts.set(repo.language, (counts.get(repo.language) ?? 0) + 1);
    }
    const total = Array.from(counts.values()).reduce((sum, count) => sum + count, 0);
    const slices = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count], index) => buildLanguageSlice(name, count, total, index));
    return { source: "repositories", items: collapseLanguages(slices) };
  });
}

async function fetchLanguageBytesFromGraphQL(
  username: string,
  token: string,
): Promise<LanguageSlice[] | null> {
  const query = `
    query UserLanguages($login: String!) {
      user(login: $login) {
        repositories(
          first: 100
          ownerAffiliations: OWNER
          isFork: false
          privacy: PUBLIC
          orderBy: { field: STARGAZERS, direction: DESC }
        ) {
          nodes {
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node { name color }
              }
            }
          }
        }
      }
    }
  `;
  try {
    const response = await githubGraphQL<GitHubGraphQLLanguagesResponse>(
      query,
      { login: username },
      { token },
    );
    const nodes = response.data?.user?.repositories?.nodes ?? [];
    const byName = new Map<string, { value: number; color: string | null }>();
    for (const node of nodes) {
      for (const edge of node?.languages?.edges ?? []) {
        const name = edge?.node?.name;
        const size = Number(edge?.size) || 0;
        if (!name || size <= 0) continue;
        const existing = byName.get(name);
        byName.set(name, {
          value: (existing?.value ?? 0) + size,
          color: existing?.color ?? edge?.node?.color ?? null,
        });
      }
    }
    const total = Array.from(byName.values()).reduce((sum, item) => sum + item.value, 0);
    if (total <= 0) return null;
    return Array.from(byName.entries())
      .sort((a, b) => b[1].value - a[1].value)
      .map(([name, info], index) => buildLanguageSlice(name, info.value, total, index, info.color));
  } catch {
    return null;
  }
}

export { GitHubNotFoundError };
