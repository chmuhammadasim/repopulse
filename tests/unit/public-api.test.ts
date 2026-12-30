import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { can, installationAccessWhere, resolveRole, roleAtLeast } from "@/lib/access";
import {
  API_KEY_PREFIX,
  authenticateApiKey,
  generateApiKey,
  hashApiKey,
  maskApiKeyPrefix,
  readBearerToken,
} from "@/lib/api-keys";
import { parseRepoParam } from "@/lib/public-api";

function fakeDb(key: {
  id: string;
  userId: string;
  prefix: string;
  keyHash: string;
  revokedAt: Date | null;
  githubLogin: string | null;
}) {
  const update = vi.fn().mockResolvedValue({});
  const findUnique = vi.fn().mockResolvedValue(
    key
      ? {
          id: key.id,
          userId: key.userId,
          keyHash: key.keyHash,
          revokedAt: key.revokedAt,
          user: { githubLogin: key.githubLogin },
        }
      : null,
  );
  return { db: { apiKey: { findUnique, update } } as unknown as PrismaClient, findUnique, update };
}

describe("API keys", () => {
  it("generates unique rp_live tokens and stores only a hash", () => {
    const first = generateApiKey();
    const second = generateApiKey();
    expect(first.token.startsWith(`${API_KEY_PREFIX}_${first.prefix}_`)).toBe(true);
    expect(first.token).not.toBe(second.token);
    expect(first.prefix).toMatch(/^[a-f0-9]{8}$/);
    expect(first.token).not.toContain(first.keyHash);
    expect(first.keyHash).toHaveLength(64);
    expect(first.keyHash).toBe(hashApiKey(first.token));
    expect(maskApiKeyPrefix(first.prefix)).toContain(first.prefix);
  });

  it("authenticates a valid bearer token and records last use", async () => {
    const key = generateApiKey();
    const { db, update } = fakeDb({
      id: "key_1",
      userId: "user_1",
      prefix: key.prefix,
      keyHash: key.keyHash,
      revokedAt: null,
      githubLogin: "octocat",
    });
    const auth = await authenticateApiKey(
      new Request("http://localhost/api/v1/me", {
        headers: { authorization: `Bearer ${key.token}` },
      }),
      db,
    );
    expect(auth.ok).toBe(true);
    if (auth.ok) {
      expect(auth.userId).toBe("user_1");
      expect(auth.githubLogin).toBe("octocat");
      expect(auth.keyId).toBe("key_1");
    }
    expect(update).toHaveBeenCalledWith({
      where: { id: "key_1" },
      data: { lastUsedAt: expect.any(Date) },
    });
  });

  it("rejects malformed, wrong, revoked and missing keys", async () => {
    const key = generateApiKey();
    const request = (header?: string) =>
      new Request("http://localhost/api/v1/me", {
        headers: header ? { authorization: header } : {},
      });
    const valid = fakeDb({
      id: "key_1",
      userId: "user_1",
      prefix: key.prefix,
      keyHash: key.keyHash,
      revokedAt: null,
      githubLogin: "octocat",
    });
    expect((await authenticateApiKey(request(), valid.db)).ok).toBe(false);
    expect((await authenticateApiKey(request("Bearer not-a-key"), valid.db)).ok).toBe(false);
    const wrongSecret = `${API_KEY_PREFIX}_${key.prefix}_${"a".repeat(43)}`;
    const wrong = await authenticateApiKey(request(`Bearer ${wrongSecret}`), valid.db);
    expect(wrong.ok).toBe(false);
    if (!wrong.ok) expect(wrong.response.status).toBe(401);

    const revoked = fakeDb({
      id: "key_1",
      userId: "user_1",
      prefix: key.prefix,
      keyHash: key.keyHash,
      revokedAt: new Date(),
      githubLogin: "octocat",
    });
    const denied = await authenticateApiKey(request(`Bearer ${key.token}`), revoked.db);
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.response.status).toBe(401);

    const missing = fakeDb({
      id: "",
      userId: "",
      prefix: key.prefix,
      keyHash: key.keyHash,
      revokedAt: null,
      githubLogin: null,
    });
    missing.findUnique.mockResolvedValue(null);
    expect((await authenticateApiKey(request(`Bearer ${key.token}`), missing.db)).ok).toBe(false);
  });

  it("reads bearer tokens case-insensitively and validates repo params", () => {
    expect(
      readBearerToken(new Request("http://x", { headers: { authorization: "bearer abc" } })),
    ).toBe("abc");
    expect(
      readBearerToken(new Request("http://x", { headers: { authorization: "Basic abc" } })),
    ).toBeNull();
    expect(parseRepoParam("octocat/Hello-World")).toEqual({
      owner: "octocat",
      name: "Hello-World",
      fullName: "octocat/Hello-World",
    });
    expect(parseRepoParam("octocat/..")).toBeNull();
    expect(parseRepoParam("not a repo")).toBeNull();
    expect(parseRepoParam(null)).toBeNull();
  });
});

describe("role capabilities", () => {
  it("enforces the role hierarchy and capability boundaries", () => {
    expect(roleAtLeast("OWNER", "ADMIN")).toBe(true);
    expect(roleAtLeast("ADMIN", "OWNER")).toBe(false);
    expect(roleAtLeast(null, "VIEWER")).toBe(false);
    expect(can("VIEWER", "read")).toBe(true);
    expect(can("VIEWER", "export")).toBe(true);
    expect(can("VIEWER", "sync")).toBe(false);
    expect(can("ADMIN", "sync")).toBe(true);
    expect(can("ADMIN", "manageMembers")).toBe(true);
    expect(can("ADMIN", "disconnect")).toBe(false);
    expect(can("OWNER", "disconnect")).toBe(true);
    expect(resolveRole({ userId: "u1", memberRole: "VIEWER" })).toBe("OWNER");
    expect(resolveRole({ userId: null, memberRole: "admin" })).toBe("VIEWER");
    expect(resolveRole({ userId: null })).toBeNull();
    expect(installationAccessWhere("u1")).toEqual({
      OR: [{ userId: "u1" }, { members: { some: { userId: "u1" } } }],
    });
  });
});
