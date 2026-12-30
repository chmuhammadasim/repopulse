import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import { getAuthSecret } from "@/lib/auth-secret";
import { getDb, isDatabaseConfigured } from "@/lib/db";

const authSecret = getAuthSecret();

async function upsertGitHubUser(input: {
  githubId: string;
  githubLogin: string | null;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}): Promise<string | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    const db = getDb();
    let githubId: bigint;
    try {
      githubId = BigInt(input.githubId);
    } catch {
      return null;
    }
    const existing = await db.user.findUnique({ where: { githubId } });
    if (existing) {
      const updated = await db.user.update({
        where: { id: existing.id },
        data: {
          name: input.name ?? existing.name,
          email: input.email ?? existing.email,
          image: input.image ?? existing.image,
          githubLogin: input.githubLogin ?? existing.githubLogin,
        },
      });
      return updated.id;
    }
    const created = await db.user.create({
      data: {
        githubId,
        githubLogin: input.githubLogin,
        name: input.name ?? null,
        email: input.email ?? null,
        image: input.image ?? null,
      },
    });
    return created.id;
  } catch (error) {
    console.error(
      "[auth] failed to persist GitHub user:",
      error instanceof Error ? error.name : "unknown error",
    );
    return null;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: authSecret,
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
  },
  pages: {
    signIn: "/signin",
    error: "/signin",
  },
  providers: [
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID ?? "",
      clientSecret: process.env.GITHUB_CLIENT_SECRET ?? "",
      authorization: { params: { scope: "read:user user:email" } },
    }),
  ],
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account?.provider === "github") {
        const ghProfile = profile as
          { login?: string; id?: number; avatar_url?: string } | null | undefined;
        const login = ghProfile?.login ?? null;
        token.githubId = account.providerAccountId;
        token.githubLogin = login ?? undefined;
        // Kept only inside the encrypted server-side JWT for the setup callback.
        token.oauthAccessToken = account.access_token;
        const userId = await upsertGitHubUser({
          githubId: account.providerAccountId,
          githubLogin: login,
          name: token.name,
          email: token.email,
          image: token.picture,
        });
        if (userId) token.userId = userId;
      } else if (!token.userId && token.githubId && isDatabaseConfigured()) {
        // DB may have been configured after the session was issued.
        const userId = await upsertGitHubUser({
          githubId: String(token.githubId),
          githubLogin: token.githubLogin ?? null,
          name: token.name,
          email: token.email,
          image: token.picture,
        });
        if (userId) token.userId = userId;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.userId ?? "";
        session.user.githubLogin = token.githubLogin ?? null;
        session.user.githubId = token.githubId ?? null;
      }
      return session;
    },
    redirect({ url, baseUrl }) {
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      try {
        if (new URL(url).origin === new URL(baseUrl).origin) return url;
      } catch {
        // fall through
      }
      return baseUrl;
    },
  },
});
