/**
 * Auth cookies. Both are httpOnly (invisible to JS — XSS can't exfiltrate),
 * SameSite=Lax (CSRF mitigation for top-level POSTs), Secure in production.
 *
 * The refresh cookie is path="/" so the middleware can read it on any route
 * and silently mint a fresh access token (sliding session) — otherwise users
 * get bounced to login every 15 minutes when the access token expires. It
 * stays httpOnly + Secure + SameSite=Lax, so the exposure increase is minimal.
 */
import type { NextResponse } from "next/server";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
} from "@/lib/auth/jwt";

export const ACCESS_COOKIE = "access_token";
export const REFRESH_COOKIE = "refresh_token";
/**
 * Stores the campus choice for unauthenticated (guest) users so they see
 * items from their campus without logging in. Not httpOnly — the client-side
 * campus picker reads it to skip the selector when a campus is already set.
 */
export const GUEST_CAMPUS_COOKIE = "guest_campus";
const REFRESH_COOKIE_PATH = "/";

const isProd = process.env.NODE_ENV === "production";

const baseFlags = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: isProd,
};

export function setAuthCookies(
  res: NextResponse,
  tokens: { accessToken: string; refreshToken: string }
): void {
  res.cookies.set(ACCESS_COOKIE, tokens.accessToken, {
    ...baseFlags,
    path: "/",
    maxAge: ACCESS_TOKEN_TTL_SECONDS,
  });
  res.cookies.set(REFRESH_COOKIE, tokens.refreshToken, {
    ...baseFlags,
    path: REFRESH_COOKIE_PATH,
    maxAge: REFRESH_TOKEN_TTL_SECONDS,
  });
}

export function clearAuthCookies(res: NextResponse): void {
  res.cookies.set(ACCESS_COOKIE, "", { ...baseFlags, path: "/", maxAge: 0 });
  res.cookies.set(REFRESH_COOKIE, "", {
    ...baseFlags,
    path: REFRESH_COOKIE_PATH,
    maxAge: 0,
  });
}

/** 1 year — guest campus choice persists until they sign up / clear cookies. */
const GUEST_CAMPUS_TTL = 60 * 60 * 24 * 365;

export function setGuestCampusCookie(
  res: NextResponse,
  campusId: string
): void {
  res.cookies.set(GUEST_CAMPUS_COOKIE, campusId, {
    httpOnly: false, // client JS needs to read it on the picker page
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: GUEST_CAMPUS_TTL,
  });
}
