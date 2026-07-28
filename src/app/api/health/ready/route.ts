/**
 * GET /api/health/ready — READINESS probe (deep check).
 *
 * 200 only when the app can reach the database. Use this for monitoring/alerts
 * and manual diagnostics — NOT as the platform startup health check (that's
 * the liveness probe at /api/health, which must never depend on the DB).
 */
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;

    // Temporary debug: check campus approval settings & migration status
    const campuses = await db.campus.findMany({
      select: { id: true, name: true, requireApprovalToList: true },
    });
    const pendingCount = await db.item.count({
      where: { status: "PENDING_APPROVAL" },
    });

    return NextResponse.json(
      {
        status: "ready",
        debug: {
          campuses: campuses.map((c) => ({
            name: c.name,
            requireApprovalToList: c.requireApprovalToList,
          })),
          pendingItems: pendingCount,
        },
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json({ status: "degraded" }, { status: 503 });
  }
}
