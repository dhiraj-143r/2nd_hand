/**
 * POST /api/auth/google/native-callback
 *
 * Accepts an ID token from the native Google Sign-In SDK.
 * Verifies it, finds/creates the user, and returns JWT tokens.
 *
 * This is used by the Android app's native Google Sign-In flow,
 * which shows a native account picker (not Chrome Custom Tab).
 *
 * WHY THIS EXISTS:
 * The Chrome Custom Tab OAuth flow requires active Google sessions
 * in Chrome to show the account picker. The native SDK uses the
 * Android AccountManager instead, which ALWAYS has access to all
 * Google accounts on the device.
 */
import { NextResponse } from "next/server";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { db } from "@/lib/db";
import { signAccessToken, signRefreshToken } from "@/lib/auth/jwt";
import { persistRefreshToken } from "@/lib/auth/tokens";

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

export async function POST(req: Request) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.farzii.store";

  try {
    const body = await req.json();
    const idToken = body.idToken as string;

    if (!idToken) {
      return NextResponse.json(
        { success: false, error: { code: "MISSING_TOKEN", message: "Missing idToken" } },
        { status: 400 }
      );
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      console.error("[native-callback] Missing GOOGLE_CLIENT_ID");
      return NextResponse.json(
        { success: false, error: { code: "CONFIG_ERROR", message: "Server misconfigured" } },
        { status: 500 }
      );
    }

    // ---- Verify the ID token ----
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
        console.error("[native-callback] Missing claims:", JSON.stringify(payload).slice(0, 300));
        return NextResponse.json(
          { success: false, error: { code: "INVALID_TOKEN", message: "Invalid token claims" } },
          { status: 401 }
        );
      }

      claims = {
        sub: payload.sub,
        email: payload.email.toLowerCase().trim(),
        email_verified: payload.email_verified === true,
        name: payload.name,
        picture: typeof payload.picture === "string" ? payload.picture : undefined,
      };
    } catch (verifyErr) {
      console.error("[native-callback] Token verification failed:", verifyErr);
      return NextResponse.json(
        { success: false, error: { code: "VERIFY_FAILED", message: "Token verification failed" } },
        { status: 401 }
      );
    }

    if (!claims.email_verified) {
      return NextResponse.json(
        { success: false, error: { code: "EMAIL_NOT_VERIFIED", message: "Email not verified" } },
        { status: 403 }
      );
    }

    // ---- Find or create user ----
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
      console.error("[native-callback] Database error:", dbErr);
      return NextResponse.json(
        { success: false, error: { code: "DB_ERROR", message: "Database error" } },
        { status: 500 }
      );
    }

    // ---- Issue JWT tokens ----
    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken({ sub: user.id, role: user.role, campusId: user.campusId }),
      signRefreshToken(user.id, user.campusId),
    ]);
    await persistRefreshToken(user.id, refreshToken);

    const nextPath = !user.campusId
      ? `/select-campus?next=/`
      : "/";

    console.log("[native-callback] Success: user", user.id, claims.email);

    return NextResponse.json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        nextPath,
      },
    });
  } catch (err) {
    console.error("[native-callback] Unexpected error:", err);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Unexpected error" } },
      { status: 500 }
    );
  }
}
