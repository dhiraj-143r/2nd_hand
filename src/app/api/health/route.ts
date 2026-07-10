/**
 * GET /api/health — LIVENESS probe for the platform (App Runner / ALB).
 *
 * Always 200 if the process is up. Deliberately does NOT touch the database:
 * a health check must test that the app is alive, not that a dependency is
 * reachable — otherwise a transient DB blip during startup crash-loops the
 * whole service (which is exactly what failed the first App Runner deploy).
 *
 * For a real DB readiness signal, use /api/health/ready (below).
 */
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    { status: "ok", time: new Date().toISOString() },
    { status: 200 }
  );
}
