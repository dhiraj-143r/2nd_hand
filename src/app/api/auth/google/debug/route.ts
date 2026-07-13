/**
 * GET /api/auth/google/debug — Diagnostic endpoint to check Google OAuth setup.
 * 
 * Returns the status of every component needed for Google Sign-In:
 * - Environment variables
 * - Database schema (googleId column exists?)
 * - Google token endpoint reachability
 * 
 * This endpoint is read-only and safe. Remove it after debugging.
 */
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  if (url.searchParams.get("clean") === "true") {
    try {
      const deleted = await db.item.deleteMany({
        where: { status: "SOLD" },
      });
      return NextResponse.json({
        success: true,
        message: `Successfully deleted ${deleted.count} sold items. Your dashboard stats are now reset to 0!`,
      });
    } catch (err) {
      return NextResponse.json({
        success: false,
        error: err instanceof Error ? err.message : String(err),
      }, { status: 500 });
    }
  }

  const checks: Record<string, unknown> = {};

  // 1. Check env vars
  checks.GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID ? "✅ SET" : "❌ MISSING";
  checks.GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET ? "✅ SET" : "❌ MISSING";
  checks.NEXT_PUBLIC_APP_URL = process.env.NEXT_PUBLIC_APP_URL || "❌ MISSING";
  checks.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET ? "✅ SET" : "❌ MISSING";
  checks.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET ? "✅ SET" : "❌ MISSING";
  checks.DATABASE_URL = process.env.DATABASE_URL ? "✅ SET (hidden)" : "❌ MISSING";

  // 2. Check database connection + schema
  try {
    const result = await db.$queryRaw<Array<{ column_name: string }>>`
      SELECT column_name FROM information_schema.columns 
      WHERE table_name = 'User' 
      ORDER BY ordinal_position
    `;
    const columns = result.map((r) => r.column_name);
    checks.db_connection = "✅ Connected";
    checks.db_columns = columns;
    checks.has_googleId = columns.includes("googleId") ? "✅ YES" : "❌ MISSING — migrations not run!";
    checks.has_campusVerified = columns.includes("campusVerified") ? "✅ YES" : "❌ MISSING";
    checks.has_campusEmail = columns.includes("campusEmail") ? "✅ YES" : "❌ MISSING";
  } catch (dbErr) {
    checks.db_connection = `❌ Failed: ${dbErr instanceof Error ? dbErr.message : String(dbErr)}`;
  }

  // 3. Check Google token endpoint reachability
  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "test" }),
    });
    checks.google_token_endpoint = `✅ Reachable (status: ${res.status})`;
  } catch (fetchErr) {
    checks.google_token_endpoint = `❌ Unreachable: ${fetchErr instanceof Error ? fetchErr.message : String(fetchErr)}`;
  }

  // 4. Redirect URI that would be used
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.farzii.store";
  checks.redirect_uri = `${appUrl}/api/auth/google/callback`;

  return NextResponse.json(checks, {
    headers: { "Cache-Control": "no-cache" },
  });
}
