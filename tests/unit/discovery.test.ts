import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  enabled: { value: false },
  getInstallationToken: vi.fn(),
  listInstallationRepos: vi.fn(),
  githubGraphQL: vi.fn(),
}));

vi.mock("@/lib/env", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/env")>()),
  isGraphQLDiscoveryEnabled: () => mocks.enabled.value,
}));
vi.mock("@/lib/github/app", () => ({
  getInstallationToken: mocks.getInstallationToken,
  listInstallationRepos: mocks.listInstallationRepos,
}));
vi.mock("@/lib/github/graphql", () => ({
  githubGraphQL: mocks.githubGraphQL,
}));

import { discoverInstallationRepos } from "@/lib/github/discovery";

const restRepo = {
  id: 1,
  name: "rest-repo",
  full_name: "acme/rest-repo",
  private: false,
  owner: { login: "acme", id: 10 },
  html_url: "https://github.com/acme/rest-repo",
  description: null,
  fork: false,
  created_at: "2025-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
  pushed_at: "2026-01-01T00:00:00.000Z",
  homepage: null,
  size: 10,
  stargazers_count: 1,
  watchers_count: 1,
  language: "TypeScript",
  forks_count: 0,
  open_issues_count: 0,
  default_branch: "main",
  subscribers_count: 1,
};

describe("installation repository discovery", () => {
  beforeEach(() => {
    mocks.enabled.value = false;
    mocks.getInstallationToken.mockReset().mockResolvedValue("ghs_test_token");
    mocks.listInstallationRepos.mockReset().mockResolvedValue([restRepo]);
    mocks.githubGraphQL.mockReset();
  });

  it("keeps using REST for organizations when GraphQL discovery is disabled", async () => {
    const result = await discoverInstallationRepos(42, "acme", "Organization");
    expect(result).toEqual({ repos: [restRepo], source: "rest" });
    expect(mocks.listInstallationRepos).toHaveBeenCalledWith(42);
    expect(mocks.githubGraphQL).not.toHaveBeenCalled();
  });

  it("keeps using REST for user accounts even when the flag is enabled", async () => {
    mocks.enabled.value = true;
    const result = await discoverInstallationRepos(42, "octocat", "User");
    expect(result.source).toBe("rest");
    expect(mocks.githubGraphQL).not.toHaveBeenCalled();
  });

  it("discovers organization repositories over GraphQL and maps metadata", async () => {
    mocks.enabled.value = true;
    mocks.githubGraphQL.mockResolvedValue({
      data: {
        organization: {
          repositories: {
            totalCount: 1,
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: [
              {
                databaseId: 99,
                name: "gql-repo",
                nameWithOwner: "acme/gql-repo",
                isPrivate: true,
                url: "https://github.com/acme/gql-repo",
                description: "Found over GraphQL",
                homepageUrl: "https://example.com",
                primaryLanguage: { name: "Rust" },
                defaultBranchRef: { name: "trunk" },
                stargazerCount: 12,
                forkCount: 3,
                watchers: { totalCount: 8 },
                openIssues: { totalCount: 2 },
                pushedAt: "2026-12-01T00:00:00.000Z",
                createdAt: "2024-01-01T00:00:00.000Z",
              },
            ],
          },
        },
      },
    });

    const result = await discoverInstallationRepos(42, "acme", "organization");
    expect(result.source).toBe("graphql");
    expect(result.repos).toHaveLength(1);
    expect(result.repos[0]).toMatchObject({
      id: 99,
      name: "gql-repo",
      full_name: "acme/gql-repo",
      private: true,
      owner: { login: "acme" },
      description: "Found over GraphQL",
      homepage: "https://example.com",
      language: "Rust",
      default_branch: "trunk",
      stargazers_count: 12,
      forks_count: 3,
      watchers_count: 8,
      subscribers_count: 8,
      open_issues_count: 2,
      pushed_at: "2026-12-01T00:00:00.000Z",
      created_at: "2024-01-01T00:00:00.000Z",
    });
    expect(mocks.getInstallationToken).toHaveBeenCalledWith(42);
    expect(mocks.listInstallationRepos).not.toHaveBeenCalled();
    expect(mocks.githubGraphQL).toHaveBeenCalledWith(
      expect.stringContaining("organization(login: $login)"),
      { login: "acme", first: 100, cursor: null },
      { token: "ghs_test_token" },
    );
  });

  it("falls back to REST when the GraphQL request fails", async () => {
    mocks.enabled.value = true;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mocks.githubGraphQL.mockRejectedValue(new Error("GraphQL unavailable"));

    const result = await discoverInstallationRepos(42, "acme", "Organization");
    expect(result).toEqual({ repos: [restRepo], source: "rest" });
    expect(mocks.listInstallationRepos).toHaveBeenCalledWith(42);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("falls back to REST when GraphQL omits the organization connection", async () => {
    mocks.enabled.value = true;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mocks.githubGraphQL.mockResolvedValue({ data: { organization: null } });

    const result = await discoverInstallationRepos(42, "acme", "Organization");
    expect(result.source).toBe("rest");
    expect(result.repos).toEqual([restRepo]);
    warn.mockRestore();
  });
});
