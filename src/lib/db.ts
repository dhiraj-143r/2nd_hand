import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * Append connection-pool parameters to DATABASE_URL for production.
 *
 * - connection_limit: max concurrent connections this process holds open.
 *   Default Prisma is num_cpus * 2 + 1, which on a 2-vCPU Fargate task is 5.
 *   We bump to 10 so DB-heavy request bursts don't queue behind each other,
 *   but stay below PostgreSQL's default max_connections (100). With 4–12 ECS
 *   tasks, 10 × 12 = 120 — safe headroom for admin/migration connections.
 *
 * - pool_timeout: seconds a request waits for a free connection before failing.
 *   Default is 10s; we set 15s so transient spikes don't immediately 500.
 */
function pooledUrl(): string | undefined {
  const base = process.env.DATABASE_URL;
  if (!base || process.env.NODE_ENV !== "production") return undefined;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}connection_limit=10&pool_timeout=15`;
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    datasourceUrl: pooledUrl(),
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

