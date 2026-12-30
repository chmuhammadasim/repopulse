import { createHash } from "node:crypto";

/** One-way short hash for rate-limit keys and audit metadata (never reversible). */
export function hashIdentifier(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 24);
}
