import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Verify GitHub's `X-Hub-Signature-256` header against the raw request body.
 * Uses a constant-time comparison and never throws on malformed input.
 */
export function verifyGitHubWebhookSignature(
  rawBody: string | Buffer,
  signatureHeader: string | null | undefined,
  secret: string | undefined | null,
): boolean {
  if (!secret || !signatureHeader) return false;
  const provided = signatureHeader.trim();
  if (!provided.startsWith("sha256=")) return false;
  const providedHex = provided.slice("sha256=".length);
  if (!/^[0-9a-fA-F]{64}$/.test(providedHex)) return false;

  const expectedHex = createHmac("sha256", secret).update(rawBody).digest("hex");
  const providedBuffer = Buffer.from(providedHex.toLowerCase(), "hex");
  const expectedBuffer = Buffer.from(expectedHex, "hex");
  if (providedBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(providedBuffer, expectedBuffer);
}

/** Helper used by tests and local webhook simulators. */
export function signWebhookPayload(rawBody: string, secret: string): string {
  return `sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`;
}
