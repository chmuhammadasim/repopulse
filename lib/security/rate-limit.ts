import { isRedisConfigured } from "@/lib/env";
import { hashIdentifier } from "@/lib/security/hash";

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, MemoryBucket>();
const MAX_BUCKETS = 5000;

export function resetMemoryRateLimits() {
  buckets.clear();
}

function prune(now: number) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  while (buckets.size >= MAX_BUCKETS) {
    const oldest = buckets.keys().next().value;
    if (oldest === undefined) break;
    buckets.delete(oldest);
  }
}

function memoryLimit(key: string, options: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  prune(now);
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + options.windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  const remaining = Math.max(0, options.limit - bucket.count);
  return {
    allowed: bucket.count <= options.limit,
    limit: options.limit,
    remaining,
    resetAt: bucket.resetAt,
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
}

async function redisLimit(key: string, options: RateLimitOptions): Promise<RateLimitResult | null> {
  if (!isRedisConfigured()) return null;
  const url = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/+$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    const response = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([
        ["INCR", key],
        ["PEXPIRE", key, options.windowMs, "NX"],
        ["PTTL", key],
      ]),
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as Array<{ result?: number | null; error?: string }>;
    const count = Number(data[0]?.result ?? 0);
    const pttlRaw = Number(data[2]?.result ?? options.windowMs);
    const pttl = Number.isFinite(pttlRaw) && pttlRaw > 0 ? pttlRaw : options.windowMs;
    if (!Number.isFinite(count) || data[0]?.error) return null;
    return {
      allowed: count <= options.limit,
      limit: options.limit,
      remaining: Math.max(0, options.limit - count),
      resetAt: Date.now() + pttl,
      retryAfterSeconds: Math.max(1, Math.ceil(pttl / 1000)),
    };
  } catch {
    return null;
  }
}

/**
 * Fixed-window rate limiter. Uses Upstash Redis when configured (shared across
 * instances) and falls back to bounded in-memory buckets otherwise.
 */
export async function rateLimit(
  scope: string,
  identifier: string,
  options: RateLimitOptions,
): Promise<RateLimitResult> {
  const hashed = hashIdentifier(identifier);
  const key = `rl:${scope}:${hashed}`;
  const remote = await redisLimit(key, options);
  if (remote) return remote;
  return memoryLimit(key, options);
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
    ...(result.allowed ? {} : { "Retry-After": String(result.retryAfterSeconds) }),
  };
}
