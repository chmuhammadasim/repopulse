import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      githubLogin?: string | null;
      githubId?: string | null;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userId?: string;
    githubLogin?: string;
    githubId?: string;
    /** GitHub OAuth access token used once by the installation setup callback. */
    oauthAccessToken?: string;
  }
}
