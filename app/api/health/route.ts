import { NextResponse } from "next/server";
import { getDb, isDatabaseConfigured } from "@/lib/db";
import {
  env,
  isAuthConfigured,
  isGitHubAppConfigured,
  isRedisConfigured,
  validateEnv,
} from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DatabaseState = "connected" | "not_configured" | "unreachable";

async function checkDatabase(): Promise<DatabaseState> {
  if (!isDatabaseConfigured()) return "not_configured";
  try {
    await getDb().$queryRaw`SELECT 1`;
    return "connected";
  } catch {
    return "unreachable";
  }
}

export async function GET() {
  const envCheck = validateEnv(process.env);
  const database = await checkDatabase();
  const checks = {
    database,
    auth: isAuthConfigured() ? "configured" : "not_configured",
    githubApp: isGitHubAppConfigured() ? "configured" : "not_configured",
    githubToken: env.GITHUB_TOKEN ? "configured" : "not_configured",
    redisCache: isRedisConfigured() ? "configured" : "in_memory",
    cronSecret: env.CRON_SECRET ? "configured" : "not_configured",
  };
  const degraded = database === "unreachable" || !envCheck.success;
  return NextResponse.json(
    {
      status: degraded ? "degraded" : "ok",
      service: "repopulse",
      version: "1.0.0",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      environmentValid: envCheck.success,
      checks,
    },
    {
      status: degraded ? 503 : 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
