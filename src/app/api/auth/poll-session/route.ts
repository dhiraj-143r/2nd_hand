/**
 * GET /api/auth/poll-session?sessionId=...
 *
 * The WebView polls this endpoint to check if Google OAuth has completed.
 * Returns { success: true, data: { ready: true } } when tokens are ready,
 * then the WebView claims them via /api/auth/claim-session.
 */
import { NextResponse } from "next/server";
import { hasPendingLogin } from "@/lib/auth/pending-logins";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const sessionId = url.searchParams.get("sessionId");

  if (!sessionId) {
    return NextResponse.json(
      { success: false, error: { code: "MISSING_SESSION", message: "Missing sessionId" } },
      { status: 400 }
    );
  }

  const ready = hasPendingLogin(sessionId);

  return NextResponse.json({
    success: true,
    data: { ready },
  });
}
