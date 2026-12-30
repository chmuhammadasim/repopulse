"use server";

import { signIn, signOut } from "@/lib/auth";

export async function signInWithGitHub(formData?: FormData) {
  const raw = formData?.get("callbackUrl");
  const callbackUrl =
    typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/dashboard";
  await signIn("github", { redirectTo: callbackUrl });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
