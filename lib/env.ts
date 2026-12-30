import { z } from "zod";

const optionalString = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().optional(),
);

/**
 * Schema for validating server environment variables. Kept separate from
 * accessors so `/api/health`, scripts and tests can report missing config
 * without crashing the whole process at import time.
 */
export const envSchema = z.object({
  DATABASE_URL: optionalString.refine(
    (value) => value === undefined || /^postgres(ql)?:\/\//.test(value),
    "DATABASE_URL must be a postgresql:// connection string",
  ),
  AUTH_SECRET: optionalString.refine(
    (value) => value === undefined || value.length >= 16,
    "AUTH_SECRET must be at least 16 characters",
  ),
  AUTH_URL: optionalString,
  AUTH_TRUST_HOST: optionalString,
  GITHUB_CLIENT_ID: optionalString,
  GITHUB_CLIENT_SECRET: optionalString,
  GITHUB_TOKEN: optionalString,
  GITHUB_APP_ID: optionalString,
  GITHUB_APP_SLUG: optionalString,
  GITHUB_APP_PRIVATE_KEY: optionalString,
  GITHUB_WEBHOOK_SECRET: optionalString,
  CRON_SECRET: optionalString,
  NEXT_PUBLIC_APP_URL: optionalString,
  UPSTASH_REDIS_REST_URL: optionalString,
  UPSTASH_REDIS_REST_TOKEN: optionalString,
  SYNC_MAX_REPOS_PER_RUN: optionalString,
  SYNC_CONCURRENCY: optionalString,
  SYNC_MAX_ATTEMPTS: optionalString,
  SYNC_QUEUE_BATCH: optionalString,
  GITHUB_REQUEST_TIMEOUT_MS: optionalString,
  GITHUB_GRAPHQL_DISCOVERY: optionalString,
  ARCHIVE_S3_ENDPOINT: optionalString,
  ARCHIVE_S3_BUCKET: optionalString,
  ARCHIVE_S3_REGION: optionalString,
  ARCHIVE_S3_ACCESS_KEY_ID: optionalString,
  ARCHIVE_S3_SECRET_ACCESS_KEY: optionalString,
  ARCHIVE_S3_PREFIX: optionalString,
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(source: Record<string, string | undefined> = process.env) {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    return {
      success: false as const,
      errors: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    };
  }
  return { success: true as const, env: parsed.data };
}

function read(key: string): string | undefined {
  const value = process.env[key];
  return value && value.trim() !== "" ? value.trim() : undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(read("DATABASE_URL"));
}

export function isAuthConfigured(): boolean {
  return Boolean(read("GITHUB_CLIENT_ID") && read("GITHUB_CLIENT_SECRET") && read("AUTH_SECRET"));
}

export function isGitHubAppConfigured(): boolean {
  return Boolean(
    read("GITHUB_APP_ID") && read("GITHUB_APP_PRIVATE_KEY") && read("GITHUB_APP_SLUG"),
  );
}

export function isRedisConfigured(): boolean {
  return Boolean(read("UPSTASH_REDIS_REST_URL") && read("UPSTASH_REDIS_REST_TOKEN"));
}

export function isArchiveConfigured(): boolean {
  return Boolean(
    read("ARCHIVE_S3_ENDPOINT") &&
    read("ARCHIVE_S3_BUCKET") &&
    read("ARCHIVE_S3_ACCESS_KEY_ID") &&
    read("ARCHIVE_S3_SECRET_ACCESS_KEY"),
  );
}

export function isGraphQLDiscoveryEnabled(): boolean {
  const value = read("GITHUB_GRAPHQL_DISCOVERY")?.toLowerCase();
  return value === "1" || value === "true" || value === "on" || value === "yes";
}

export function getAppUrl(): string {
  const url = read("NEXT_PUBLIC_APP_URL") ?? "http://localhost:3000";
  return url.replace(/\/+$/, "");
}

export function getAppSlug(): string {
  return read("GITHUB_APP_SLUG") ?? "";
}

export function getPositiveInt(key: string, fallback: number, min = 1, max = 10_000): number {
  const raw = read(key);
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

export const env = {
  get DATABASE_URL() {
    return read("DATABASE_URL");
  },
  get AUTH_SECRET() {
    return read("AUTH_SECRET");
  },
  get GITHUB_TOKEN() {
    return read("GITHUB_TOKEN");
  },
  get GITHUB_APP_ID() {
    return read("GITHUB_APP_ID");
  },
  get GITHUB_APP_PRIVATE_KEY() {
    return read("GITHUB_APP_PRIVATE_KEY");
  },
  get GITHUB_APP_SLUG() {
    return read("GITHUB_APP_SLUG");
  },
  get GITHUB_WEBHOOK_SECRET() {
    return read("GITHUB_WEBHOOK_SECRET");
  },
  get CRON_SECRET() {
    return read("CRON_SECRET");
  },
  get ARCHIVE_S3_ENDPOINT() {
    return read("ARCHIVE_S3_ENDPOINT");
  },
  get ARCHIVE_S3_BUCKET() {
    return read("ARCHIVE_S3_BUCKET");
  },
  get ARCHIVE_S3_REGION() {
    return read("ARCHIVE_S3_REGION") ?? "auto";
  },
  get ARCHIVE_S3_ACCESS_KEY_ID() {
    return read("ARCHIVE_S3_ACCESS_KEY_ID");
  },
  get ARCHIVE_S3_SECRET_ACCESS_KEY() {
    return read("ARCHIVE_S3_SECRET_ACCESS_KEY");
  },
  get ARCHIVE_S3_PREFIX() {
    return read("ARCHIVE_S3_PREFIX") ?? "traffic";
  },
};
