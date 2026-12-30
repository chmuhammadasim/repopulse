import { isGraphQLDiscoveryEnabled } from "@/lib/env";
import { getInstallationToken, listInstallationRepos } from "@/lib/github/app";
import { githubGraphQL } from "@/lib/github/graphql";
import type { GitHubRepo } from "@/lib/github/types";

const MAX_PAGES = 10;
const PAGE_SIZE = 100;

interface GraphQLRepoNode {
  databaseId?: number | null;
  name?: string;
  nameWithOwner?: string;
  isPrivate?: boolean;
  url?: string;
  description?: string | null;
  homepageUrl?: string | null;
  primaryLanguage?: { name?: string | null } | null;
  defaultBranchRef?: { name?: string | null } | null;
  stargazerCount?: number;
  forkCount?: number;
  watchers?: { totalCount?: number } | null;
  openIssues?: { totalCount?: number } | null;
  pushedAt?: string | null;
  createdAt?: string | null;
}

interface OrgReposResponse {
  data?: {
    organization?: {
      repositories?: {
        totalCount?: number;
        pageInfo?: { hasNextPage?: boolean; endCursor?: string | null };
        nodes?: Array<GraphQLRepoNode | null>;
      };
    } | null;
  };
}

const ORG_REPOS_QUERY = `
  query InstallationOrgRepos($login: String!, $first: Int!, $cursor: String) {
    organization(login: $login) {
      repositories(
        first: $first
        after: $cursor
        orderBy: { field: NAME, direction: ASC }
        ownerAffiliations: [ORGANIZATION]
      ) {
        totalCount
        pageInfo { hasNextPage endCursor }
        nodes {
          databaseId
          name
          nameWithOwner
          isPrivate
          url
          description
          homepageUrl
          primaryLanguage { name }
          defaultBranchRef { name }
          stargazerCount
          forkCount
          watchers { totalCount }
          openIssues: issues(states: OPEN) { totalCount }
          pushedAt
          createdAt
        }
      }
    }
  }
`;

function mapNode(node: GraphQLRepoNode, fallbackOwner: string): GitHubRepo | null {
  if (!node.databaseId || !node.name || !node.nameWithOwner) return null;
  const ownerLogin = node.nameWithOwner.split("/")[0] || fallbackOwner;
  return {
    id: node.databaseId,
    name: node.name,
    full_name: node.nameWithOwner,
    private: Boolean(node.isPrivate),
    owner: { login: ownerLogin, id: 0 },
    html_url: node.url ?? `https://github.com/${node.nameWithOwner}`,
    description: node.description ?? null,
    fork: false,
    created_at: node.createdAt ?? new Date(0).toISOString(),
    updated_at: node.pushedAt ?? node.createdAt ?? new Date(0).toISOString(),
    pushed_at: node.pushedAt ?? null,
    homepage: node.homepageUrl ?? null,
    size: 0,
    stargazers_count: node.stargazerCount ?? 0,
    watchers_count: node.watchers?.totalCount ?? 0,
    language: node.primaryLanguage?.name ?? null,
    forks_count: node.forkCount ?? 0,
    open_issues_count: node.openIssues?.totalCount ?? 0,
    default_branch: node.defaultBranchRef?.name ?? "main",
    subscribers_count: node.watchers?.totalCount ?? 0,
  };
}

/**
 * List an organization installation's repositories via GitHub GraphQL.
 * Only meaningful for organization accounts: user accounts keep using the
 * authoritative REST installation endpoint because GraphQL has no viewer
 * connection for installation tokens.
 */
export async function listOrgInstallationReposGraphQL(
  installationId: number | bigint | string,
  organizationLogin: string,
): Promise<GitHubRepo[]> {
  const token = await getInstallationToken(installationId);
  const repos: GitHubRepo[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const variables: Record<string, unknown> = {
      login: organizationLogin,
      first: PAGE_SIZE,
      cursor,
    };
    const payload: OrgReposResponse = await githubGraphQL<OrgReposResponse>(
      ORG_REPOS_QUERY,
      variables,
      { token },
    );
    const connection:
      | NonNullable<
          NonNullable<NonNullable<OrgReposResponse["data"]>["organization"]>["repositories"]
        >
      | undefined = payload.data?.organization?.repositories;
    if (!connection) {
      throw new Error("GraphQL organization lookup returned no repositories connection");
    }
    for (const node of connection.nodes ?? []) {
      if (!node) continue;
      const repo = mapNode(node, organizationLogin);
      if (repo) repos.push(repo);
    }
    if (!connection.pageInfo?.hasNextPage || !connection.pageInfo.endCursor) break;
    if (repos.length >= (connection.totalCount ?? repos.length)) break;
    cursor = connection.pageInfo.endCursor;
  }
  return repos;
}

export interface InstallationRepoDiscovery {
  repos: GitHubRepo[];
  source: "graphql" | "rest";
}

/**
 * Discover installation repositories, preferring GraphQL for organizations
 * when `GITHUB_GRAPHQL_DISCOVERY` is enabled. Any GraphQL failure falls back
 * to the REST installation endpoint so syncs never depend on GraphQL.
 */
export async function discoverInstallationRepos(
  installationId: number | bigint | string,
  accountLogin: string,
  accountType: string,
): Promise<InstallationRepoDiscovery> {
  if (isGraphQLDiscoveryEnabled() && accountType.toLowerCase() === "organization") {
    try {
      const repos = await listOrgInstallationReposGraphQL(installationId, accountLogin);
      return { repos, source: "graphql" };
    } catch (error) {
      console.warn(
        "[github] GraphQL discovery failed, falling back to REST:",
        error instanceof Error ? error.name : "unknown",
      );
    }
  }
  return { repos: await listInstallationRepos(installationId), source: "rest" };
}
