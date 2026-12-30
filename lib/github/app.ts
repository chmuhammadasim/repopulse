import { createSign } from "node:crypto";
import { env, isGitHubAppConfigured } from "@/lib/env";
import { githubFetch } from "@/lib/github/rest";
import type {
  GitHubInstallationPayload,
  GitHubRepo,
  InstallationRepositoriesResponse,
  InstallationTokenResponse,
  TrafficClonesResponse,
  TrafficPath,
  TrafficReferrer,
  TrafficViewsResponse,
} from "@/lib/github/types";

export class GitHubAppNotConfiguredError extends Error {
  constructor() {
    super("GitHub App is not configured");
    this.name = "GitHubAppNotConfiguredError";
  }
}

interface CachedToken {
  token: string;
  expiresAt: number;
}

const tokenCache = new Map<string, CachedToken>();
const tokenInflight = new Map<string, Promise<string>>();

export function clearInstallationTokenCache() {
  tokenCache.clear();
  tokenInflight.clear();
}

function normalizePrivateKey(raw: string): string {
  // Environment variables frequently store newlines as literal "\n".
  return raw.includes("\\n") ? raw.replace(/\\n/g, "\n") : raw;
}

/** Create a short-lived RS256 GitHub App JWT. Exported for tests. */
export function buildAppJwt(
  appId: string,
  privateKey: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      iat: nowSeconds - 60,
      exp: nowSeconds + 540,
      iss: appId,
    }),
  ).toString("base64url");
  const unsigned = `${header}.${payload}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  const signature = signer.sign(normalizePrivateKey(privateKey)).toString("base64url");
  return `${unsigned}.${signature}`;
}

function requireAppConfig(): { appId: string; privateKey: string } {
  if (!isGitHubAppConfigured()) throw new GitHubAppNotConfiguredError();
  const appId = env.GITHUB_APP_ID;
  const privateKey = env.GITHUB_APP_PRIVATE_KEY;
  if (!appId || !privateKey) throw new GitHubAppNotConfiguredError();
  return { appId, privateKey };
}

export function getAppJwt(): string {
  const { appId, privateKey } = requireAppConfig();
  return buildAppJwt(appId, privateKey);
}

/** Mint (or reuse) an installation access token. Tokens live only in memory. */
export async function getInstallationToken(
  installationId: number | bigint | string,
  options: { forceRefresh?: boolean } = {},
): Promise<string> {
  const key = String(installationId);
  const cached = tokenCache.get(key);
  if (!options.forceRefresh && cached && cached.expiresAt > Date.now()) {
    return cached.token;
  }
  const pending = tokenInflight.get(key);
  if (!options.forceRefresh && pending) return pending;
  const mint = (async () => {
    const jwt = getAppJwt();
    const response = await githubFetch<InstallationTokenResponse>(
      `/app/installations/${encodeURIComponent(key)}/access_tokens`,
      { method: "POST", token: jwt, maxRetries: 1 },
    );
    const expiresAt = new Date(response.expires_at).getTime();
    tokenCache.set(key, {
      token: response.token,
      expiresAt: Number.isFinite(expiresAt) ? expiresAt - 60_000 : Date.now() + 30 * 60_000,
    });
    return response.token;
  })();
  tokenInflight.set(key, mint);
  try {
    return await mint;
  } finally {
    tokenInflight.delete(key);
  }
}

export async function getInstallation(
  installationId: number | bigint | string,
): Promise<GitHubInstallationPayload> {
  const jwt = getAppJwt();
  return githubFetch<GitHubInstallationPayload>(
    `/app/installations/${encodeURIComponent(String(installationId))}`,
    { token: jwt, maxRetries: 1 },
  );
}

/** List every repository the installation has been granted. */
export async function listInstallationRepos(
  installationId: number | bigint | string,
): Promise<GitHubRepo[]> {
  const token = await getInstallationToken(installationId);
  const repos: GitHubRepo[] = [];
  const perPage = 100;
  for (let page = 1; page <= 10; page += 1) {
    const batch = await githubFetch<InstallationRepositoriesResponse>(
      "/installation/repositories",
      {
        token,
        searchParams: { per_page: perPage, page },
      },
    );
    const items = Array.isArray(batch.repositories) ? batch.repositories : [];
    repos.push(...items);
    if (items.length < perPage || repos.length >= (batch.total_count ?? repos.length)) break;
  }
  return repos;
}

export async function fetchInstallationRepo(
  installationId: number | bigint | string,
  owner: string,
  repo: string,
  options: { forceRefresh?: boolean } = {},
): Promise<GitHubRepo> {
  const token = await getInstallationToken(installationId, options);
  return githubFetch<GitHubRepo>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    { token, maxRetries: 1 },
  );
}

export async function fetchTrafficViews(
  installationId: number | bigint | string,
  owner: string,
  repo: string,
): Promise<TrafficViewsResponse> {
  const token = await getInstallationToken(installationId);
  return githubFetch<TrafficViewsResponse>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/traffic/views`,
    { token, searchParams: { per: "day" } },
  );
}

export async function fetchTrafficClones(
  installationId: number | bigint | string,
  owner: string,
  repo: string,
): Promise<TrafficClonesResponse> {
  const token = await getInstallationToken(installationId);
  return githubFetch<TrafficClonesResponse>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/traffic/clones`,
    { token, searchParams: { per: "day" } },
  );
}

export async function fetchTrafficReferrers(
  installationId: number | bigint | string,
  owner: string,
  repo: string,
): Promise<TrafficReferrer[]> {
  const token = await getInstallationToken(installationId);
  const result = await githubFetch<TrafficReferrer[]>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/traffic/popular/referrers`,
    { token },
  );
  return Array.isArray(result) ? result : [];
}

export async function fetchPopularPaths(
  installationId: number | bigint | string,
  owner: string,
  repo: string,
): Promise<TrafficPath[]> {
  const token = await getInstallationToken(installationId);
  const result = await githubFetch<TrafficPath[]>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/traffic/popular/paths`,
    { token },
  );
  return Array.isArray(result) ? result : [];
}

/**
 * Confirm that a signed-in GitHub user actually has access to an installation
 * using their OAuth token (never trust the installation_id query parameter).
 */
export async function verifyUserInstallationAccess(
  userAccessToken: string,
  installationId: number | bigint | string,
): Promise<boolean> {
  if (!userAccessToken) return false;
  try {
    await githubFetch<unknown>(
      `/user/installations/${encodeURIComponent(String(installationId))}/repositories`,
      { token: userAccessToken, searchParams: { per_page: 1 }, maxRetries: 0, timeoutMs: 6_000 },
    );
    return true;
  } catch {
    return false;
  }
}

export function getInstallUrl(): string | null {
  if (!isGitHubAppConfigured()) return null;
  const slug = env.GITHUB_APP_SLUG;
  if (!slug) return null;
  return `https://github.com/apps/${encodeURIComponent(slug)}/installations/new`;
}
