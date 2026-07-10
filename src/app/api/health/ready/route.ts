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
    return NextResponse.json({ status: "ready" }, { status: 200 });
  } catch {
    return NextResponse.json({ status: "degraded" }, { status: 503 });
  }
}
