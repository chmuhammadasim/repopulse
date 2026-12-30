import { PrismaClient } from "@prisma/client";
import { isDatabaseConfigured } from "@/lib/env";

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super("Database is not configured");
    this.name = "DatabaseNotConfiguredError";
  }
}

const globalForPrisma = globalThis as unknown as { __repopulsePrisma?: PrismaClient };

/**
 * Lazy Prisma singleton. Pages and public SVG routes work without a database
 * (guest mode); only connected features call this accessor.
 */
export function getDb(): PrismaClient {
  if (!isDatabaseConfigured()) throw new DatabaseNotConfiguredError();
  if (!globalForPrisma.__repopulsePrisma) {
    globalForPrisma.__repopulsePrisma = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    });
  }
  return globalForPrisma.__repopulsePrisma;
}

export { isDatabaseConfigured };
