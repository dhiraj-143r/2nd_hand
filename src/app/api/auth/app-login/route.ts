/**
 * GET /api/auth/app-login — Cookie handoff for the native Android app.
 *
 * WHY THIS EXISTS:
 * In Capacitor WebViews, `fetch()` does NOT reliably persist `Set-Cookie`
 * headers. This is a known WebView limitation across Android devices.
 *
 * Instead, the CapacitorListener navigates the WebView directly to this
 * endpoint via `window.location.href`. This is a regular page navigation,
 * and WebViews DO process `Set-Cookie` on navigations.
 *
 * CRITICAL: We return a 200 OK with an HTML page (not a 307 redirect)
 * because some Android WebViews also drop `Set-Cookie` headers on redirect
 * responses. The 200 OK guarantees cookies are stored, and then JavaScript
 * does the redirect to the final destination.
 *
 * FLOW:
 *   1. Google OAuth callback redirects to bridge page
 *   2. Bridge page opens farzii://login?tokens=...
 *   3. CapacitorListener catches the custom scheme URL
 *   4. Listener navigates WebView to: /api/auth/app-login?accessToken=...&refreshToken=...&next=/
 *   5. THIS endpoint returns 200 OK with Set-Cookie headers + HTML that redirects
 *   6. User is now logged in ✅
 *
 * SECURITY:
 *   - Tokens are passed over HTTPS (encrypted in transit)
 *   - Tokens are immediately converted to HttpOnly cookies (not accessible via JS)
 *   - The `next` param is validated to prevent open redirects
 */
import { NextResponse } from "next/server";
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
  const accessToken = url.searchParams.get("accessToken");
  const refreshToken = url.searchParams.get("refreshToken");
  const next = url.searchParams.get("next") || "/";

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.farzii.store";

  if (!accessToken || !refreshToken) {
    console.error("[app-login] Missing tokens");
    return NextResponse.redirect(`${appUrl}/login?error=missing_tokens`);
  }

  // Validate the `next` param: must be a relative path (no open redirect)
  const safePath = next.startsWith("/") ? next : "/";
  const destination = `${appUrl}${safePath}`;

  // Build an HTML page that redirects via JavaScript.
  // We do NOT use NextResponse.redirect() because some Android WebViews
  // drop Set-Cookie headers on 3xx redirect responses.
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
  </style>
</head>
<body>
  <div>
    <div class="spinner"></div>
    <p>Logging you in...</p>
  </div>
  <script>
    // Small delay to ensure cookies are fully written by the browser
    setTimeout(function() {
      window.location.replace(${JSON.stringify(destination)});
    }, 100);
  </script>
</body>
</html>`;

  console.log("[app-login] Setting cookies via 200 OK, then JS redirect to:", destination);

  // Return 200 OK with cookies — this is the key difference from redirect.
  // The WebView processes Set-Cookie on 200 responses reliably.
  const res = new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });

  // Set cookies manually (same config as setAuthCookies, but on NextResponse directly)
  const baseFlags = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProd,
    path: "/",
  };

  res.cookies.set(ACCESS_COOKIE, accessToken, {
    ...baseFlags,
    maxAge: ACCESS_TOKEN_TTL_SECONDS,
  });
  res.cookies.set(REFRESH_COOKIE, refreshToken, {
    ...baseFlags,
    maxAge: REFRESH_TOKEN_TTL_SECONDS,
  });

  return res;
}
