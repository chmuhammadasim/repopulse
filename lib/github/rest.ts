export const GITHUB_API_BASE = "https://api.github.com";
export const GITHUB_API_VERSION = "2022-11-28";

export class GitHubApiError extends Error {
  readonly status: number;
  readonly rateLimited: boolean;
  readonly resetAt: Date | null;

  constructor(
    message: string,
    options: { status?: number; rateLimited?: boolean; resetAt?: Date | null } = {},
  ) {
    super(message);
    this.name = "GitHubApiError";
    this.status = options.status ?? 0;
    this.rateLimited = options.rateLimited ?? false;
    this.resetAt = options.resetAt ?? null;
  }
}

export class GitHubNotFoundError extends GitHubApiError {
  constructor(message = "GitHub resource not found") {
    super(message, { status: 404 });
    this.name = "GitHubNotFoundError";
  }
}

export class GitHubRateLimitError extends GitHubApiError {
  constructor(status: number, resetAt: Date | null) {
    super("GitHub API rate limit exceeded", { status, rateLimited: true, resetAt });
    this.name = "GitHubRateLimitError";
  }
}

export interface GitHubFetchOptions {
  token?: string | null;
  searchParams?: Record<string, string | number | boolean | undefined>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
}

function requestTimeoutMs(): number {
  const raw = Number(process.env.GITHUB_REQUEST_TIMEOUT_MS);
  return Number.isFinite(raw) && raw >= 1000 ? raw : 10_000;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function backoffDelay(attempt: number, baseDelayMs: number): number {
  const exponential = baseDelayMs * 2 ** attempt;
  return Math.min(5_000, exponential + Math.floor(Math.random() * Math.min(150, baseDelayMs)));
}

function parseResetHeader(headers: Headers, retryAfter: string | null): Date | null {
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return new Date(Date.now() + Math.max(0, seconds) * 1000);
    const date = new Date(retryAfter);
    if (!Number.isNaN(date.getTime())) return date;
  }
  const reset = headers.get("x-ratelimit-reset");
  if (reset) {
    const epoch = Number(reset);
    if (Number.isFinite(epoch)) return new Date(epoch * 1000);
  }
  return null;
}

function buildUrl(
  path: string,
  searchParams?: Record<string, string | number | boolean | undefined>,
): string {
  const url = new URL(path.startsWith("http") ? path : `${GITHUB_API_BASE}${path}`);
  if (searchParams) {
    for (const [key, value] of Object.entries(searchParams)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

/**
 * Minimal, resilient GitHub REST client. Retries transient failures and short
 * rate-limit waits with exponential backoff; never logs credentials.
 */
export async function githubFetch<T>(path: string, options: GitHubFetchOptions = {}): Promise<T> {
  const {
    token,
    searchParams,
    timeoutMs = requestTimeoutMs(),
    maxRetries = 2,
    baseDelayMs = 300,
    maxDelayMs = 4_000,
    method = "GET",
    body,
  } = options;

  const url = buildUrl(path, searchParams);
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": GITHUB_API_VERSION,
    "User-Agent": "RepoPulse/1.0",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let lastError: GitHubApiError | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const response = await fetch(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });

      if (response.ok) {
        if (response.status === 204) return undefined as T;
        return (await response.json()) as T;
      }

      if (response.status === 404) {
        throw new GitHubNotFoundError();
      }

      const remaining = response.headers.get("x-ratelimit-remaining");
      const retryAfter = response.headers.get("retry-after");
      const resetAt = parseResetHeader(response.headers, retryAfter);
      let rateLimited = response.status === 429 || remaining === "0" || retryAfter !== null;

      if (!rateLimited && response.status === 403) {
        const text = await response.text().catch(() => "");
        rateLimited = /rate limit|abuse detection|secondary rate/i.test(text);
      }

      if (rateLimited) {
        const error = new GitHubRateLimitError(response.status, resetAt);
        const waitMs = resetAt ? resetAt.getTime() - Date.now() : 0;
        if (attempt < maxRetries && waitMs >= 0 && waitMs <= maxDelayMs) {
          await sleep(Math.max(waitMs, 250));
          lastError = error;
          continue;
        }
        throw error;
      }

      const retryable = response.status >= 500 || response.status === 408;
      const error = new GitHubApiError(`GitHub API request failed (${response.status})`, {
        status: response.status,
      });
      if (retryable && attempt < maxRetries) {
        lastError = error;
        await sleep(backoffDelay(attempt, baseDelayMs));
        continue;
      }
      throw error;
    } catch (error) {
      if (error instanceof GitHubApiError) {
        if (
          !(error instanceof GitHubNotFoundError) &&
          !(error instanceof GitHubRateLimitError) &&
          error.status >= 500 &&
          attempt < maxRetries
        ) {
          lastError = error;
          await sleep(backoffDelay(attempt, baseDelayMs));
          continue;
        }
        throw error;
      }
      // Network error or timeout.
      const wrapped = new GitHubApiError("GitHub API is unreachable", { status: 0 });
      if (attempt < maxRetries) {
        lastError = wrapped;
        await sleep(backoffDelay(attempt, baseDelayMs));
        continue;
      }
      throw wrapped;
    }
  }

  throw lastError ?? new GitHubApiError("GitHub API request failed");
}

/** Fetch up to `maxPages` pages of a list endpoint. */
export async function githubPaginated<T>(
  path: string,
  options: GitHubFetchOptions & { maxPages?: number; perPage?: number } = {},
): Promise<T[]> {
  const { maxPages = 3, perPage = 100, searchParams, ...rest } = options;
  const items: T[] = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const batch = await githubFetch<T[]>(path, {
      ...rest,
      searchParams: { ...searchParams, per_page: perPage, page },
    });
    if (!Array.isArray(batch)) break;
    items.push(...batch);
    if (batch.length < perPage) break;
  }
  return items;
}
