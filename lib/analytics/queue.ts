export const QUEUE_STATUSES = [
  "QUEUED",
  "RUNNING",
  "RETRYING",
  "SUCCEEDED",
  "DEAD_LETTER",
] as const;

export type QueueStatus = (typeof QUEUE_STATUSES)[number];

export const BASE_RETRY_DELAY_MS = 60_000;
export const MAX_RETRY_DELAY_MS = 30 * 60_000;
const RETRY_DELAYS_MS = [60_000, 5 * 60_000, 15 * 60_000] as const;

/**
 * Retry backoff: 1m, 5m, 15m, then a 30m cap for each later attempt.
 * `attempt` is the 1-based number of the attempt that just failed.
 */
export function retryBackoffMs(attempt: number): number {
  const safeAttempt = Math.max(1, Math.floor(attempt));
  if (safeAttempt <= RETRY_DELAYS_MS.length) {
    return RETRY_DELAYS_MS[safeAttempt - 1]!;
  }
  return MAX_RETRY_DELAY_MS;
}

export interface FailureTransition {
  status: "RETRYING" | "DEAD_LETTER";
  attempts: number;
  nextAttemptAt: Date;
  lastError: string;
}

/** Compute the next queue state after a failed sync attempt. */
export function failureTransition(
  previousAttempts: number,
  maxAttempts: number,
  error: string,
  now: Date = new Date(),
): FailureTransition {
  const limit = Math.max(1, Math.floor(maxAttempts));
  const attempts = Math.max(0, Math.floor(previousAttempts)) + 1;
  const lastError = error.slice(0, 1000);
  if (attempts >= limit) {
    return { status: "DEAD_LETTER", attempts, nextAttemptAt: now, lastError };
  }
  return {
    status: "RETRYING",
    attempts,
    nextAttemptAt: new Date(now.getTime() + retryBackoffMs(attempts)),
    lastError,
  };
}
