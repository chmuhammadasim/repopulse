import type { Prisma, PrismaClient } from "@prisma/client";

export const ROLES = ["OWNER", "ADMIN", "VIEWER"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_RANK: Record<Role, number> = {
  VIEWER: 1,
  ADMIN: 2,
  OWNER: 3,
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function normalizeRole(value: unknown): Role {
  return isRole(value) ? value : "VIEWER";
}

export function roleAtLeast(role: Role | null | undefined, minimum: Role): boolean {
  if (!role) return false;
  return ROLE_RANK[role] >= ROLE_RANK[minimum];
}

/** A member can read an installation when it is linked as owner or member. */
export function installationAccessWhere(userId: string): Prisma.GitHubInstallationWhereInput {
  return {
    OR: [{ userId }, { members: { some: { userId } } }],
  };
}

export function resolveRole(input: {
  userId: string | null;
  memberRole?: string | null;
}): Role | null {
  if (input.userId) return "OWNER";
  return input.memberRole ? normalizeRole(input.memberRole) : null;
}

export async function getInstallationRole(
  db: PrismaClient,
  userId: string,
  installationRecordId: string,
): Promise<Role | null> {
  const installation = await db.gitHubInstallation.findFirst({
    where: { id: installationRecordId, ...installationAccessWhere(userId) },
    select: {
      userId: true,
      members: { where: { userId }, select: { role: true }, take: 1 },
    },
  });
  if (!installation) return null;
  return resolveRole({
    userId: installation.userId === userId ? userId : null,
    memberRole: installation.members[0]?.role,
  });
}

export async function requireInstallationRole(
  db: PrismaClient,
  userId: string,
  installationRecordId: string,
  minimum: Role,
): Promise<{ role: Role } | { role: null }> {
  const role = await getInstallationRole(db, userId, installationRecordId);
  if (!role || !roleAtLeast(role, minimum)) return { role: null };
  return { role };
}

export const ROLE_CAPABILITIES = {
  read: "VIEWER",
  export: "VIEWER",
  sync: "ADMIN",
  manageRepositories: "ADMIN",
  manageQueue: "ADMIN",
  manageMembers: "ADMIN",
  manageOwners: "OWNER",
  disconnect: "OWNER",
} as const satisfies Record<string, Role>;

export function can(
  role: Role | null | undefined,
  capability: keyof typeof ROLE_CAPABILITIES,
): boolean {
  return roleAtLeast(role, ROLE_CAPABILITIES[capability]);
}
