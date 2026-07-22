/**
 * GET /api/auth/google/callback — OAuth2 redirect callback.
 *
 * Google redirects the user here after they authenticate. We:
 *   1. Exchange the authorization code for an ID token.
 *   2. Verify the ID token (signature + audience + issuer).
 *   3. Find or create the user.
 *   4. For web: Set auth cookies and redirect.
 *   5. For native app: Store tokens in pending-logins store so the
 *      WebView can pick them up via polling (no custom URL schemes needed).
 */
import { NextResponse } from "next/server";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { db } from "@/lib/db";
import { signAccessToken, signRefreshToken } from "@/lib/auth/jwt";
import { persistRefreshToken } from "@/lib/auth/tokens";
import { setAuthCookies } from "@/lib/auth/cookies";
import { storePendingLogin } from "@/lib/auth/pending-logins";

// Google's public key set — jose caches this automatically.
const GOOGLE_JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs")
);

interface GoogleClaims {
  sub: string;
  email: string;
  email_verified: boolean;
  name: string;
  picture?: string;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state"); // contains nextPath + sessionId
  const error = url.searchParams.get("error");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.farzii.store";
  
  let nextPath = "/";
  let isApp = false;
  let sessionId: string | null = null;
  
  // Parse state: format is "app:SESSION_ID:NEXT_PATH" for native app
  // or just "NEXT_PATH" for web
  if (state) {
    if (state.startsWith("app:")) {
      isApp = true;
      const afterApp = state.slice(4); // remove "app:"
      const colonIdx = afterApp.indexOf(":");
      if (colonIdx !== -1) {
        sessionId = afterApp.slice(0, colonIdx);
        nextPath = afterApp.slice(colonIdx + 1) || "/";
      } else {
        // Legacy format: "app:/path" (no sessionId)
        nextPath = afterApp || "/";
      }
    } else {
      nextPath = state;
    }
  }

  console.log("[auth/google/callback] isApp:", isApp, "sessionId:", sessionId?.slice(0, 8), "nextPath:", nextPath);

  // If Google returned an error (user cancelled, etc.)
  if (error) {
    console.warn("[auth/google/callback] Google returned error:", error);
    return NextResponse.redirect(
      `${appUrl}/login?error=google_cancelled`
    );
  }

  if (!code) {
    return NextResponse.redirect(`${appUrl}/login?error=missing_code`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    console.error("[auth/google/callback] Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET");
    return NextResponse.redirect(`${appUrl}/login?error=config_error`);
  }

  // Build the redirect URI (must match what was sent in the auth request).
  const redirectUri = `${appUrl}/api/auth/google/callback`;

  try {
    // ---- Step 1: Exchange auth code for tokens ----
    let tokenData;
    try {
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
      });

      if (!tokenRes.ok) {
        const body = await tokenRes.text();
        console.error("[auth/google/callback] Token exchange failed:", tokenRes.status, body);
        return NextResponse.redirect(`${appUrl}/login?error=token_exchange`);
      }

      tokenData = await tokenRes.json();
    } catch (fetchErr) {
      console.error("[auth/google/callback] Token fetch error:", fetchErr);
      return NextResponse.redirect(`${appUrl}/login?error=token_exchange`);
    }

    const idToken = tokenData.id_token as string;
    if (!idToken) {
      console.error("[auth/google/callback] No id_token in response:", JSON.stringify(tokenData).slice(0, 200));
      return NextResponse.redirect(`${appUrl}/login?error=no_id_token`);
    }

    // ---- Step 2: Verify the ID token ----
    let claims: GoogleClaims;
    try {
      const { payload } = await jwtVerify(idToken, GOOGLE_JWKS, {
        issuer: ["https://accounts.google.com", "accounts.google.com"],
        audience: clientId,
      });

      if (
        typeof payload.sub !== "string" ||
        typeof payload.email !== "string" ||
        typeof payload.name !== "string"
      ) {
        console.error("[auth/google/callback] Missing claims in payload:", JSON.stringify(payload).slice(0, 300));
        return NextResponse.redirect(`${appUrl}/login?error=invalid_token`);
      }

      claims = {
        sub: payload.sub,
        email: payload.email.toLowerCase().trim(),
        email_verified: payload.email_verified === true,
        name: payload.name,
        picture:
          typeof payload.picture === "string" ? payload.picture : undefined,
      };
    } catch (verifyErr) {
      console.error("[auth/google/callback] Token verification failed:", verifyErr);
      return NextResponse.redirect(`${appUrl}/login?error=verify_failed`);
    }

    if (!claims.email_verified) {
      console.warn("[auth/google/callback] Email not verified:", claims.email);
      return NextResponse.redirect(`${appUrl}/login?error=email_not_verified`);
    }

    // ---- Step 3: Find or create user ----
    let user;
    try {
      user = await db.user.findUnique({
        where: { googleId: claims.sub },
        select: {
          id: true, email: true, name: true, role: true,
          hostel: true, avatarUrl: true, emailVerified: true,
          campusId: true,
        },
      });

      if (!user) {
        const existing = await db.user.findUnique({
          where: { email: claims.email },
          select: {
            id: true, email: true, name: true, role: true,
            hostel: true, avatarUrl: true, emailVerified: true,
            campusId: true, googleId: true,
          },
        });

        if (existing) {
          if (!existing.googleId) {
            await db.user.update({
              where: { id: existing.id },
              data: {
                googleId: claims.sub,
                emailVerified: true,
                avatarUrl: existing.avatarUrl || claims.picture || null,
              },
            });
          }
          user = existing;
        } else {
          user = await db.user.create({
            data: {
              email: claims.email,
              name: claims.name,
              googleId: claims.sub,
              emailVerified: true,
              avatarUrl: claims.picture || null,
              university: "",
            },
            select: {
              id: true, email: true, name: true, role: true,
              hostel: true, avatarUrl: true, emailVerified: true,
              campusId: true,
            },
          });
        }
      }
    } catch (dbErr) {
      console.error("[auth/google/callback] Database error:", dbErr);
      return NextResponse.redirect(`${appUrl}/login?error=db_error`);
    }

    // ---- Step 4: Issue JWT tokens ----
    try {
      const [accessToken, refreshToken] = await Promise.all([
        signAccessToken({ sub: user.id, role: user.role, campusId: user.campusId }),
        signRefreshToken(user.id, user.campusId),
      ]);
      await persistRefreshToken(user.id, refreshToken);

      // Redirect to the app (or campus picker if no campus).
      const targetPath = !user.campusId
        ? `/select-campus?next=${encodeURIComponent(nextPath)}`
        : nextPath;

      // ── NATIVE APP: Store tokens for WebView polling ──
      // The WebView is polling /api/auth/poll-session in the background.
      // We store the tokens here; the WebView picks them up and claims
      // them via /api/auth/claim-session (which sets cookies in the WebView).
      // This avoids ALL custom URL scheme / bridge page issues.
      if (isApp && sessionId) {
        storePendingLogin(sessionId, { accessToken, refreshToken });
        console.log("[auth/google/callback] Native app: stored tokens for session", sessionId.slice(0, 8), "user", user.id);
        
        // Show a success page in the Chrome Custom Tab.
        // The user can close it manually, or the WebView will auto-close it.
        const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Login Successful!</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      background: #09090b; color: #fff;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      display: flex; align-items: center; justify-content: center;
      min-height: 100vh; text-align: center;
    }
    .container { padding: 2rem; }
    .checkmark {
      width: 64px; height: 64px; margin: 0 auto 1.5rem;
      background: rgba(34, 197, 94, 0.15);
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
    }
    .checkmark svg { width: 32px; height: 32px; color: #22c55e; }
    h1 { font-size: 1.5rem; font-weight: 600; margin: 0 0 0.75rem; }
    p { font-size: 0.875rem; color: #a1a1aa; margin: 0 0 0.5rem; line-height: 1.5; }
    .hint { font-size: 0.75rem; color: #71717a; margin-top: 1.5rem; }
  </style>
</head>
<body>
  <div class="container">
    <div class="checkmark">
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/>
      </svg>
    </div>
    <h1>Login Successful! ✅</h1>
    <p>You can now return to the FARZii app.</p>
    <p>The app will log you in automatically.</p>
    <p class="hint">Tap the ← back button or switch to FARZii</p>
  </div>
</body>
</html>`;
        return new NextResponse(html, {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }

      // ── LEGACY APP FLOW (no sessionId — fallback to bridge page) ──
      if (isApp) {
        const bridgeUrl = `${appUrl}/auth/app-bridge?accessToken=${encodeURIComponent(accessToken)}&refreshToken=${encodeURIComponent(refreshToken)}&next=${encodeURIComponent(targetPath)}`;
        const res = NextResponse.redirect(bridgeUrl);
        setAuthCookies(res, { accessToken, refreshToken });
        console.log("[auth/google/callback] Native app (legacy): user", user.id, "→ bridge page");
        return res;
      }

      // ── WEB FLOW ──
      const destination = `${appUrl}${targetPath}`;
      const res = NextResponse.redirect(destination);
      setAuthCookies(res, { accessToken, refreshToken });
      console.log("[auth/google/callback] Success: user", user.id, "→", destination);
      return res;
    } catch (jwtErr) {
      console.error("[auth/google/callback] JWT/cookie error:", jwtErr);
      return NextResponse.redirect(`${appUrl}/login?error=jwt_error`);
    }
  } catch (err) {
    console.error("[auth/google/callback] Unexpected error:", err);
    return NextResponse.redirect(`${appUrl}/login?error=server_error`);
  }
}


