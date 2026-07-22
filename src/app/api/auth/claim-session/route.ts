/**
 * GET /api/auth/claim-session?sessionId=...
 *
 * Called by the WebView after polling confirms tokens are ready.
 * Claims the tokens (one-time use), sets HttpOnly cookies, and
 * returns an HTML page that redirects via JavaScript.
 *
 * WHY HTML INSTEAD OF 307:
 * Some Android WebViews drop Set-Cookie on redirect responses.
 * Returning 200 OK + cookies + JS redirect guarantees cookies persist.
 */
import { NextResponse } from "next/server";
import { claimPendingLogin } from "@/lib/auth/pending-logins";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
} from "@/lib/auth/cookies";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
} from "@/lib/auth/jwt";

const isProd = process.env.NODE_ENV === "production";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const sessionId = url.searchParams.get("sessionId");
  const next = url.searchParams.get("next") || "/";

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.farzii.store";

  if (!sessionId) {
    return NextResponse.redirect(`${appUrl}/login?error=missing_session`);
  }

  const tokens = claimPendingLogin(sessionId);
  if (!tokens) {
    return NextResponse.redirect(`${appUrl}/login?error=session_expired`);
  }

  const safePath = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const destination = `${appUrl}${safePath}`;

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Logged in!</title>
  <style>
    body {
      margin: 0; background: #09090b; color: #fff;
      font-family: -apple-system, sans-serif;
      display: flex; align-items: center; justify-content: center;
      min-height: 100vh; text-align: center;
    }
    .spinner {
      width: 32px; height: 32px;
      border: 3px solid rgba(34,197,94,0.2);
      border-top-color: #22c55e;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin: 0 auto 1rem;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    p { font-size: 0.875rem; color: #a1a1aa; }
  </style>
</head>
<body>
  <div>
    <div class="spinner"></div>
    <p>Welcome! Logging you in...</p>
  </div>
  <script>
    setTimeout(function() {
      window.location.replace(${JSON.stringify(destination)});
    }, 150);
  </script>
</body>
</html>`;

  console.log("[claim-session] Setting cookies via 200 OK for session", sessionId.slice(0, 8));

  const res = new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });

  const baseFlags = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProd,
    path: "/",
  };

  res.cookies.set(ACCESS_COOKIE, tokens.accessToken, {
    ...baseFlags,
    maxAge: ACCESS_TOKEN_TTL_SECONDS,
  });
  res.cookies.set(REFRESH_COOKIE, tokens.refreshToken, {
    ...baseFlags,
    maxAge: REFRESH_TOKEN_TTL_SECONDS,
  });

  return res;
}
