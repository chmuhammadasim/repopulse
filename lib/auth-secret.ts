const isBuildPhase =
  process.env.NEXT_PHASE === "phase-production-build" ||
  process.env.npm_lifecycle_event === "build";

/**
 * Resolve the Auth.js secret. Production runtimes require AUTH_SECRET; a
 * development/build-only fallback keeps local builds working without secrets.
 */
export function getAuthSecret(): string | undefined {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV !== "production" || isBuildPhase) {
    return "development-only-secret-change-me-before-deploying";
  }
  return undefined;
}
