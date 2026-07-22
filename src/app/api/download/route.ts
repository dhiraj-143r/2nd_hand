/**
 * GET /api/download — tracked APK download.
 *
 * Logs the download event (IP, user agent, referrer, optional userId)
 * then serves the APK file with appropriate headers.
 */
import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";

import { db } from "@/lib/db";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";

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

  // Log the download (fire-and-forget — don't block the file delivery)
  db.appDownload
    .create({
      data: { ip, userAgent, referrer, userId },
    })
    .catch((err) => console.error("[download] Failed to log:", err));

  // Serve the APK
  const apkPath = path.join(process.cwd(), "public", "farzii.apk");
  try {
    const buffer = await readFile(apkPath);
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.android.package-archive",
        "Content-Disposition": 'attachment; filename="farzii.apk"',
        "Content-Length": String(buffer.length),
        "Cache-Control": "no-cache",
      },
    });
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "NOT_FOUND", message: "APK not found" } },
      { status: 404 }
    );
  }
}
