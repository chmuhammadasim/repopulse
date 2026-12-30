import { describe, expect, it } from "vitest";
import { signWebhookPayload, verifyGitHubWebhookSignature } from "@/lib/security/webhook";

const SECRET = "test-webhook-secret";

describe("GitHub webhook signature verification", () => {
  const body = JSON.stringify({ action: "created", installation: { id: 42 } });

  it("accepts a valid sha256 signature", () => {
    const signature = signWebhookPayload(body, SECRET);
    expect(verifyGitHubWebhookSignature(body, signature, SECRET)).toBe(true);
  });

  it("rejects tampered bodies, wrong secrets and missing values", () => {
    const signature = signWebhookPayload(body, SECRET);
    expect(verifyGitHubWebhookSignature(`${body} `, signature, SECRET)).toBe(false);
    expect(verifyGitHubWebhookSignature(body, signature, "other-secret")).toBe(false);
    expect(verifyGitHubWebhookSignature(body, signature, undefined)).toBe(false);
    expect(verifyGitHubWebhookSignature(body, signature, "")).toBe(false);
    expect(verifyGitHubWebhookSignature(body, null, SECRET)).toBe(false);
    expect(verifyGitHubWebhookSignature(body, "", SECRET)).toBe(false);
  });

  it("rejects malformed or non-sha256 signature headers", () => {
    expect(verifyGitHubWebhookSignature(body, "sha1=abcd", SECRET)).toBe(false);
    expect(verifyGitHubWebhookSignature(body, "sha256=zzzz", SECRET)).toBe(false);
    expect(verifyGitHubWebhookSignature(body, "sha256=abcd", SECRET)).toBe(false);
    expect(verifyGitHubWebhookSignature(body, "not-a-signature", SECRET)).toBe(false);
    expect(verifyGitHubWebhookSignature(body, `sha256=${"0".repeat(64)}`, SECRET)).toBe(false);
  });

  it("accepts uppercase hex signatures", () => {
    const signature = signWebhookPayload(body, SECRET);
    const upper = `sha256=${signature.slice(7).toUpperCase()}`;
    expect(verifyGitHubWebhookSignature(body, upper, SECRET)).toBe(true);
  });

  it("works with Buffer bodies", () => {
    const signature = signWebhookPayload(body, SECRET);
    expect(verifyGitHubWebhookSignature(Buffer.from(body, "utf8"), signature, SECRET)).toBe(true);
  });
});
