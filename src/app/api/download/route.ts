/**
 * GET /api/download — tracked APK download.
 *
 * Logs the download event (IP, user agent, referrer, optional userId)
 * then redirects to the static APK file so the browser handles the
 * download natively. This is more reliable than streaming via readFile
 * because it works across all deployment environments (Docker, serverless,
 * CDN, etc.) without filesystem path issues.
 */
import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";

const APK_PATH = "/farzii.apk";

export async function GET(req: Request) {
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
    // Non-fatal — log the download without user info
  }

  // Extract tracking info
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    null;
  const userAgent = req.headers.get("user-agent") ?? null;
  const referrer = req.headers.get("referer") ?? null;

  // Log the download (fire-and-forget — don't block the redirect)
  db.appDownload
    .create({
      data: { ip, userAgent, referrer, userId },
    })
    .catch((err) => console.error("[download] Failed to log:", err));

  // Build absolute URL to the static APK in /public
  const url = new URL(req.url);
  const apkUrl = `${url.protocol}//${url.host}${APK_PATH}`;

  // Redirect to the static file — the browser downloads it natively
  return NextResponse.redirect(apkUrl, 302);
}
