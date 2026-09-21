/**
 * Route protection at the edge. Verifies the access-token JWT (signature +
 * expiry) — the cheap check that gates page access. Route handlers and
 * server components still re-verify and hit the DB for authoritative state;
 * this is defense-in-depth plus good UX, not the only line of defense.
 *
 * CAMPUS ENFORCEMENT: If a logged-in user has no campusId in their JWT,
 * they are redirected to /select-campus before accessing any protected page.
 *
 * GUEST BROWSING: Unauthenticated users can browse /browse, /items and /
 * without logging in, but they must pick a campus first (stored in a cookie).
 */
import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  signAccessToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "@/lib/auth/jwt";
import { ACCESS_COOKIE, REFRESH_COOKIE, GUEST_CAMPUS_COOKIE } from "@/lib/auth/cookies";
import { getPublicOrigin } from "@/lib/http";
import { clientIp, globalApiLimiter } from "@/lib/rate-limit";

const isProd = process.env.NODE_ENV === "production";

/** Pages the user must be able to reach even without a campus. */
const CAMPUS_EXEMPT_PATHS = [
  "/select-campus",
  "/login",
  "/signup",
  "/api/",
  "/_next/",
  "/favicon",
];

/**
 * Routes that guests (unauthenticated users) may browse freely.
 * Logged-in users still get campus enforcement on these routes.
 */
const PUBLIC_BROWSE_PATHS = ["/", "/browse", "/items/", "/api/campuses", "/api/guest/", "/api/marketing/", "/announcements"];

function isCampusExempt(pathname: string): boolean {
  return CAMPUS_EXEMPT_PATHS.some((p) => pathname.startsWith(p));
}

function isPublicBrowse(pathname: string): boolean {
  return PUBLIC_BROWSE_PATHS.some(
    (p) => pathname === p || (p.endsWith("/") && pathname.startsWith(p))
  );
}

export async function proxy(req: NextRequest) {
  return middleware(req);
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // ── Global rate limit on API routes (100 req/min/IP) ──
  // Backstop: prevents any single IP from overwhelming the server regardless
  // of which endpoint they target. Individual routes have tighter per-user
  // limits; this catches abuse that bypasses those (unauthenticated spam, etc).
  if (pathname.startsWith("/api/") && !pathname.startsWith("/api/health")) {
    const ip = clientIp(req);
    const rl = await globalApiLimiter.limit(`global:${ip}`);
    if (!rl.success) {
      return NextResponse.json(
        { success: false, error: { code: "RATE_LIMITED", message: "Too many requests. Please slow down." } },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }
  }

  const token = req.cookies.get(ACCESS_COOKIE)?.value;
  const payload = token ? await verifyAccessToken(token) : null;

  if (payload) {
    // Logged in — but do they have a campus?
    if (!payload.campusId && !isCampusExempt(pathname)) {
      const pickerUrl = new URL("/select-campus", getPublicOrigin(req));
      pickerUrl.searchParams.set("next", pathname + search);
      return NextResponse.redirect(pickerUrl);
    }
    return NextResponse.next();
  }

  // Access token missing/expired → SILENT REFRESH from the refresh cookie so
  // active users aren't bounced to login every 15 minutes. We mint a fresh
  // short-lived access token here; role is a hint only (server code always
  // re-reads the DB for authorization), so USER is safe to stamp.
  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  const refreshPayload = refresh ? await verifyRefreshToken(refresh) : null;

  if (refreshPayload) {
    const newAccess = await signAccessToken({
      sub: refreshPayload.sub,
      role: "USER",
      // Carry the campusId from the refresh token so users don't get
      // bounced to the campus picker every time the access token expires.
      campusId: refreshPayload.campusId ?? null,
    });
    // Forward the fresh token to THIS request's server components (so the page
    // renders logged-in), and also set it on the browser response.
    req.cookies.set(ACCESS_COOKIE, newAccess);
    const fwd = new Headers(req.headers);
    fwd.set(
      "cookie",
      req.cookies.getAll().map((c) => `${c.name}=${c.value}`).join("; ")
    );
    const res = NextResponse.next({ request: { headers: fwd } });
    res.cookies.set(ACCESS_COOKIE, newAccess, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      path: "/",
      maxAge: ACCESS_TOKEN_TTL_SECONDS,
    });
    return res;
  }

  // ── Guest (no session at all) ──

  // Public browsing routes: allow guests through, but they must pick a
  // campus first so items are scoped to their college.
  if (isPublicBrowse(pathname)) {
    // API routes are always let through — no campus cookie needed.
    // Pages require a campus cookie so items are scoped to the guest's college.
    if (pathname.startsWith("/api/")) {
      return NextResponse.next();
    }
    const guestCampus = req.cookies.get(GUEST_CAMPUS_COOKIE)?.value;
    if (!guestCampus) {
      const pickerUrl = new URL("/select-campus", getPublicOrigin(req));
      pickerUrl.searchParams.set("next", pathname + search);
      return NextResponse.redirect(pickerUrl);
    }
    return NextResponse.next();
  }

  // Protected route — send to login (public origin, not the internal
  // 0.0.0.0:3000 address behind App Runner).
  const loginUrl = new URL("/login", getPublicOrigin(req));
  loginUrl.searchParams.set("next", pathname + search);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Tight matcher: protected app pages + API routes. Static assets
  // (/_next/static, /_next/image, favicon) never pass through this middleware.
  matcher: [
    "/sell/:path*",
    "/chats/:path*",
    "/profile/:path*",
    "/my-listings/:path*",
    "/favorites/:path*",
    "/notifications/:path*",
    "/feedback/:path*",
    // NOTE: /admin is intentionally NOT here. It self-gates to a 404 for
    // non-admins (see requireAdmin/isAdmin), so it stays invisible — a login
    // redirect from middleware would leak that the path exists.

    // Campus enforcement — also match the home and browse pages so users
    // without a campus are always redirected to the picker.
    "/",
    "/browse/:path*",
    "/items/:path*",

    // API routes — the global rate limiter fires here.
    "/api/:path*",
  ],
};
