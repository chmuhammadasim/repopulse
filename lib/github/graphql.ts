import { GITHUB_API_BASE } from "@/lib/github/rest";

export const GITHUB_GRAPHQL_ENDPOINT = `${GITHUB_API_BASE}/graphql`;

export class GitHubGraphQLError extends Error {
  readonly errors: string[];
  constructor(message: string, errors: string[] = []) {
    super(message);
    this.name = "GitHubGraphQLError";
    this.errors = errors;
  }
}

export function isGraphQLConfigured(): boolean {
  return Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_TOKEN.trim() !== "");
}

/**
 * Small GitHub GraphQL client. Used only for optional enrichment (language
 * byte counts) when a server-side GITHUB_TOKEN is configured.
 */
export async function githubGraphQL<T>(
  query: string,
  variables: Record<string, unknown>,
  options: { token?: string | null; timeoutMs?: number } = {},
): Promise<T> {
  const token = options.token ?? process.env.GITHUB_TOKEN;
  if (!token) throw new GitHubGraphQLError("GraphQL requires a GitHub token");

  const response = await fetch(GITHUB_GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "RepoPulse/1.0",
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(options.timeoutMs ?? 8_000),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new GitHubGraphQLError(`GitHub GraphQL request failed (${response.status})`);
  }

  const payload = (await response.json()) as T & { errors?: Array<{ message?: string }> };
  if (Array.isArray(payload.errors) && payload.errors.length > 0) {
    throw new GitHubGraphQLError(
      "GitHub GraphQL returned errors",
      payload.errors.map((error) => String(error.message ?? "Unknown error")),
    );
  }
  return payload;
}
