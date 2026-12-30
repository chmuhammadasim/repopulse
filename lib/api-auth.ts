import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isDatabaseConfigured } from "@/lib/env";
import { jsonError } from "@/lib/security/http";

export type ApiUser =
  { ok: true; userId: string; githubLogin: string | null } | { ok: false; response: NextResponse };

/**
 * Authorize a dashboard API request. Verifies the Auth.js session AND that the
 * user still exists in the database (so deleted accounts lose access even if
 * an old JWT cookie is still present).
 */
export async function requireApiUser(): Promise<ApiUser> {
  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      response: jsonError("Connected mode is not configured on this server", 503),
    };
  }
  let session;
  try {
    session = await auth();
  } catch {
    return { ok: false, response: jsonError("Authentication unavailable", 503) };
  }
  const userId = session?.user?.id;
  if (!userId) {
    return { ok: false, response: jsonError("Authentication required", 401) };
  }
  try {
    const user = await getDb().user.findUnique({
      where: { id: userId },
      select: { id: true, githubLogin: true },
    });
    if (!user) {
      return { ok: false, response: jsonError("Authentication required", 401) };
    }
    return { ok: true, userId: user.id, githubLogin: user.githubLogin };
  } catch {
    return { ok: false, response: jsonError("Database unavailable", 503) };
  }
}

/** Confirm an Auth.js server-side session exists (used by dashboard pages). */
export async function getDashboardUser(): Promise<{
  userId: string;
  githubLogin: string | null;
  name: string | null;
  image: string | null;
} | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) return null;
    const user = await getDb().user.findUnique({
      where: { id: userId },
      select: { id: true, githubLogin: true, name: true, image: true },
    });
    if (!user) return null;
    return { userId: user.id, githubLogin: user.githubLogin, name: user.name, image: user.image };
  } catch {
    return null;
  }
}
