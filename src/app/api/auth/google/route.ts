/**
 * POST /api/auth/google — authenticate via Google One Tap / Sign-In.
 *
 * The client sends a Google ID token (JWT issued by accounts.google.com).
 * We verify it server-side against Google's JWKS public keys using `jose`,
 * then either log in an existing user or create a new one.
 *
 * Security:
 *   - Token is verified with the official Google JWKS endpoint (cached by jose).
 *   - Audience is checked against our GOOGLE_CLIENT_ID (prevents token theft).
 *   - Email must be verified by Google (`email_verified` claim).
 *   - Rate limited to prevent brute force.
 *   - CSRF-safe: token is posted in the body, not a cookie.
 */
import { NextResponse } from "next/server";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { db } from "@/lib/db";
import { fail, handleRouteError, ok, parseBody, tooManyRequests, badRequest } from "@/lib/api";
import { signAccessToken, signRefreshToken } from "@/lib/auth/jwt";
import { persistRefreshToken } from "@/lib/auth/tokens";
import { setAuthCookies } from "@/lib/auth/cookies";
import { clientIp, loginLimiter } from "@/lib/rate-limit";
import { z } from "zod";

const googleSchema = z.object({
  idToken: z.string().min(1, "Google ID token is required"),
});

// Google's public key set — jose caches this automatically.
const GOOGLE_JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs")
);

interface GoogleClaims {
  sub: string;           // Google user ID (stable, never changes)
  email: string;
  email_verified: boolean;
  name: string;
  picture?: string;
}

export async function POST(req: Request) {
  try {
    const rl = await loginLimiter.limit(`google-login:${clientIp(req)}`);
    if (!rl.success) return tooManyRequests(rl.retryAfterSeconds);

    const parsed = await parseBody(req, googleSchema);
    if (parsed.error) return parsed.error;

    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      console.error("[auth/google] GOOGLE_CLIENT_ID is not configured");
      return fail(500, "CONFIG_ERROR", "Google Sign-In is not configured.");
    }

    // Verify the token: signature, expiry, issuer, audience.
    let claims: GoogleClaims;
    try {
      const { payload } = await jwtVerify(parsed.data.idToken, GOOGLE_JWKS, {
        issuer: ["https://accounts.google.com", "accounts.google.com"],
        audience: clientId,
      });
      // Validate required claims are present.
      if (
        typeof payload.sub !== "string" ||
        typeof payload.email !== "string" ||
        typeof payload.name !== "string"
      ) {
        return badRequest("Invalid Google token: missing required claims.");
      }
      claims = {
        sub: payload.sub,
        email: payload.email.toLowerCase().trim(),
        email_verified: payload.email_verified === true,
        name: payload.name,
        picture: typeof payload.picture === "string" ? payload.picture : undefined,
      };
    } catch (err) {
      console.warn("[auth/google] token verification failed:", err);
      return fail(401, "INVALID_TOKEN", "Google Sign-In failed. Please try again.");
    }

    // Google must have verified the email — reject otherwise.
    if (!claims.email_verified) {
      return badRequest("Your Google email is not verified.");
    }

    // Look up by googleId first (returning user), then by email (account linking).
    let user = await db.user.findUnique({
      where: { googleId: claims.sub },
      select: {
        id: true, email: true, name: true, role: true,
        hostel: true, avatarUrl: true, emailVerified: true,
        campusId: true,
      },
    });

    if (!user) {
      // Check if an account with this email already exists (link it).
      const existing = await db.user.findUnique({
        where: { email: claims.email },
        select: {
          id: true, email: true, name: true, role: true,
          hostel: true, avatarUrl: true, emailVerified: true,
          campusId: true, googleId: true,
        },
      });

      if (existing) {
        // Link the Google account to the existing user.
        if (!existing.googleId) {
          await db.user.update({
            where: { id: existing.id },
            data: {
              googleId: claims.sub,
              emailVerified: true, // Google verified it
              avatarUrl: existing.avatarUrl || claims.picture || null,
            },
          });
        }
        user = existing;
      } else {
        // Brand new user — create account. No password needed.
        user = await db.user.create({
          data: {
            email: claims.email,
            name: claims.name,
            googleId: claims.sub,
            emailVerified: true, // Google already verified
            avatarUrl: claims.picture || null,
            university: "", // Will be set when they pick a campus
            // campusId left null — the frontend will show the campus picker
          },
          select: {
            id: true, email: true, name: true, role: true,
            hostel: true, avatarUrl: true, emailVerified: true,
            campusId: true,
          },
        });
      }
    }

    // Issue JWT tokens and set cookies.
    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken({ sub: user.id, role: user.role, campusId: user.campusId }),
      signRefreshToken(user.id, user.campusId),
    ]);
    await persistRefreshToken(user.id, refreshToken);

    const res = NextResponse.json({
      success: true,
      data: {
        user,
        // Flag tells the frontend to show the campus picker if missing.
        needsCampus: !user.campusId,
      },
    });
    setAuthCookies(res, { accessToken, refreshToken });
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
