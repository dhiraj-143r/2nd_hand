/**
 * GET /api/auth/google/callback — OAuth2 redirect callback.
 *
 * Google redirects the user here after they authenticate. We:
 *   1. Exchange the authorization code for an ID token.
 *   2. Verify the ID token (signature + audience + issuer).
 *   3. Find or create the user.
 *   4. Set auth cookies and redirect to the app.
 *
 * This is the standard, production-grade OAuth2 flow used by Gmail,
 * YouTube, and every major app. It's 100% reliable — no popup
 * blockers, no cooldown, no browser quirks.
 */
import { NextResponse } from "next/server";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { db } from "@/lib/db";
import { signAccessToken, signRefreshToken } from "@/lib/auth/jwt";
import { persistRefreshToken } from "@/lib/auth/tokens";
import { setAuthCookies } from "@/lib/auth/cookies";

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
  const state = url.searchParams.get("state"); // contains nextPath
  const error = url.searchParams.get("error");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.farzii.store";
  const nextPath = state || "/";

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

    // ---- Step 4: Issue JWT tokens and redirect ----
    try {
      const [accessToken, refreshToken] = await Promise.all([
        signAccessToken({ sub: user.id, role: user.role }),
        signRefreshToken(user.id),
      ]);
      await persistRefreshToken(user.id, refreshToken);

      // Redirect to the app (or campus picker if no campus).
      const destination = !user.campusId
        ? `${appUrl}/select-campus?next=${encodeURIComponent(nextPath)}`
        : `${appUrl}${nextPath}`;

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

