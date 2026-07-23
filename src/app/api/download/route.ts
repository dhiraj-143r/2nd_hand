/**
 * POST /api/download — log an APK download event.
 *
 * The button links directly to the static /farzii.apk file and fires
 * this POST in the background for analytics tracking only.
 */
import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";

export async function POST(req: Request) {
  // Try to identify the user (non-blocking — guests can download too)
  let userId: string | null = null;
  try {
    const cookieHeader = req.headers.get("cookie") ?? "";
    const match = cookieHeader
      .split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${ACCESS_COOKIE}=`));
    if (match) {
      const token = match.split("=").slice(1).join("=");
      const payload = await verifyAccessToken(token);
      if (payload) userId = payload.sub;
    }
  } catch {
    // Non-fatal
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    null;
  const userAgent = req.headers.get("user-agent") ?? null;
  const referrer = req.headers.get("referer") ?? null;

  db.appDownload
    .create({ data: { ip, userAgent, referrer, userId } })
    .catch((err) => console.error("[download] Failed to log:", err));

  return NextResponse.json({ ok: true });
}

// Keep GET as a simple redirect fallback in case someone hits /api/download directly
export async function GET() {
  return NextResponse.redirect("/farzii.apk", 302);
}
