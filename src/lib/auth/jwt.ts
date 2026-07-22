/**
 * JWT signing/verification with jose. Edge-safe (no Node-only imports) so the
 * middleware can verify access tokens too.
 *
 * Access token:  HS256, 15 minutes, payload { sub, role }
 * Refresh token: HS256, 7 days, payload { sub, jti } — jti makes each token
 *                unique so its SHA-256 hash can be persisted/rotated.
 */
import { SignJWT, jwtVerify } from "jose";

const ISSUER = "farzii";
const AUDIENCE = "farzii";

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 min (silently auto-refreshed)
// Effectively permanent: the user stays logged in until THEY log out (which
// revokes the refresh token + clears cookies). The middleware mints fresh
// 15-min access tokens off this long-lived refresh token on every request.
export const REFRESH_TOKEN_TTL_SECONDS = 10 * 365 * 24 * 60 * 60; // ~10 years

function secret(name: "JWT_ACCESS_SECRET" | "JWT_REFRESH_SECRET"): Uint8Array {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return new TextEncoder().encode(value);
}

export interface AccessTokenPayload {
  sub: string; // user id
  role: "USER" | "ADMIN";
  campusId?: string | null; // null = user needs to pick a campus
}

export interface RefreshTokenPayload {
  sub: string; // user id
  jti: string; // unique token id
  campusId?: string | null; // preserved so middleware can restore it
}

export async function signAccessToken(payload: AccessTokenPayload): Promise<string> {
  return new SignJWT({ role: payload.role, campusId: payload.campusId ?? null })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(secret("JWT_ACCESS_SECRET"));
}

export async function verifyAccessToken(
  token: string
): Promise<AccessTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret("JWT_ACCESS_SECRET"), {
      algorithms: ["HS256"], // explicit allowlist — never trust the header
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    if (typeof payload.sub !== "string") return null;
    if (payload.role !== "USER" && payload.role !== "ADMIN") return null;
    return {
      sub: payload.sub,
      role: payload.role,
      campusId: typeof payload.campusId === "string" ? payload.campusId : null,
    };
  } catch {
    return null;
  }
}

export async function signRefreshToken(sub: string, campusId?: string | null): Promise<string> {
  const jti = crypto.randomUUID();
  return new SignJWT({ campusId: campusId ?? null })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sub)
    .setJti(jti)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${REFRESH_TOKEN_TTL_SECONDS}s`)
    .sign(secret("JWT_REFRESH_SECRET"));
}

export async function verifyRefreshToken(
  token: string
): Promise<RefreshTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret("JWT_REFRESH_SECRET"), {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    if (typeof payload.sub !== "string" || typeof payload.jti !== "string") {
      return null;
    }
    return {
      sub: payload.sub,
      jti: payload.jti,
      campusId: typeof payload.campusId === "string" ? payload.campusId : null,
    };
  } catch {
    return null;
  }
}
