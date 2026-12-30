import { isRedisConfigured } from "@/lib/env";

interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

const MAX_ENTRIES = 1500;
const memory = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<unknown>>();

function upstashConfig(): { url: string; token: string } | null {
  if (!isRedisConfigured()) return null;
  const url = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/+$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return { url, token };
}

function pruneMemory() {
  if (memory.size <= MAX_ENTRIES) return;
  const now = Date.now();
  for (const [key, entry] of memory) {
    if (entry.expiresAt <= now) memory.delete(key);
  }
  while (memory.size > MAX_ENTRIES) {
    const oldest = memory.keys().next().value;
    if (oldest === undefined) break;
    memory.delete(oldest);
  }
}

export function clearMemoryCache() {
  memory.clear();
  inflight.clear();
}

async function redisGet<T>(key: string): Promise<T | null> {
  const config = upstashConfig();
  if (!config) return null;
  try {
    const response = await fetch(`${config.url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${config.token}` },
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { result?: string | null };
    if (typeof data.result !== "string") return null;
    return JSON.parse(data.result) as T;
  } catch {
    return null;
  }
}

async function redisSet(key: string, value: unknown, ttlMs: number) {
  const config = upstashConfig();
  if (!config) return;
  try {
    const seconds = Math.max(1, Math.ceil(ttlMs / 1000));
    await fetch(`${config.url}/set/${encodeURIComponent(key)}?EX=${seconds}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(value),
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
  } catch {
    // Cache writes are best-effort and must never break a request.
  }
}

async function redisDelete(key: string) {
  const config = upstashConfig();
  if (!config) return;
  try {
    await fetch(`${config.url}/del/${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.token}` },
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
  } catch {
    // best-effort
  }
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const entry = memory.get(key);
  if (entry) {
    if (entry.expiresAt > Date.now()) return entry.value as T;
    memory.delete(key);
  }
  const remote = await redisGet<T>(key);
  if (remote !== null) {
    memory.set(key, { value: remote, expiresAt: Date.now() + 60_000 });
    pruneMemory();
  }
  return remote;
}

export async function cacheSet(key: string, value: unknown, ttlMs: number) {
  memory.set(key, { value, expiresAt: Date.now() + ttlMs });
  pruneMemory();
  await redisSet(key, value, ttlMs);
}

export async function cacheDelete(key: string) {
  memory.delete(key);
  await redisDelete(key);
}

/**
 * Read-through cache with in-flight request coalescing. Concurrent callers for
 * the same key share a single upstream GitHub request.
 */
export async function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const hit = await cacheGet<T>(key);
  if (hit !== null) return hit;

  const pending = inflight.get(key) as Promise<T> | undefined;
  if (pending) return pending;

  const promise = (async () => {
    try {
      const value = await loader();
      await cacheSet(key, value, ttlMs);
      return value;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, promise);
  return promise;
}
