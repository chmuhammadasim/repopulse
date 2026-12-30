import type { Metadata } from "next";
import { ComponentsManager, type SavedConfig } from "@/components/dashboard/components-manager";
import { getDashboardUser } from "@/lib/api-auth";
import { getDb } from "@/lib/db";
import { getRequestBaseUrl } from "@/lib/url";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Saved components",
};

function normalizeParams(value: unknown): Record<string, string | number | boolean> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const result: Record<string, string | number | boolean> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") {
      result[key] = raw;
    }
  }
  return result;
}

export default async function DashboardComponentsPage() {
  const user = await getDashboardUser();
  if (!user) return null;
  const [baseUrl, configs] = await Promise.all([
    getRequestBaseUrl(),
    getDb().cardConfiguration.findMany({
      where: { userId: user.userId },
      orderBy: { updatedAt: "desc" },
      take: 50,
    }),
  ]);

  const saved: SavedConfig[] = configs.map((config) => ({
    id: config.id,
    name: config.name,
    endpoint: config.endpoint,
    params: normalizeParams(config.params),
    updatedAt: config.updatedAt.toISOString(),
  }));

  return <ComponentsManager initialConfigs={saved} baseUrl={baseUrl} />;
}
