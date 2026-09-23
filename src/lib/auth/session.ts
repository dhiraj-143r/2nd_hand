/**
 * Server-side session access for React Server Components and route handlers.
 * Reads the access-token cookie, verifies it, and loads a minimal user record.
 * Never trusts the JWT claims for anything beyond identity — role and
 * verification status are read fresh from the database.
 */
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import { verifyAccessToken } from "@/lib/auth/jwt";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: "USER" | "ADMIN";
  hostel: string | null;
  avatarUrl: string | null;
  emailVerified: boolean;
  /** Campus the user belongs to; null for legacy accounts predating campuses. */
  campusId: string | null;
  /** Whether the user has verified a college email for selling. */
  campusVerified: boolean;
  /** The verified college email (may differ from login email for Google users). */
  campusEmail: string | null;
}

const SESSION_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  hostel: true,
  avatarUrl: true,
  emailVerified: true,
  campusId: true,
  campusVerified: true,
  campusEmail: true,
} as const;

/** Returns the authenticated user or null. Safe to call anywhere server-side. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(ACCESS_COOKIE)?.value;
  if (!token) return null;

  const payload = await verifyAccessToken(token);
  if (!payload) return null;

  const user = await db.user.findUnique({
    where: { id: payload.sub },
    select: SESSION_USER_SELECT,
  });
  return user; // null if the account was deleted after the token was issued
}

/** Thrown by requireUser(); route handlers translate it to a 401 envelope. */
export class UnauthorizedError extends Error {
  readonly status = 401;
  constructor(message = "Authentication required") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

/** Like getCurrentUser() but throws UnauthorizedError when unauthenticated. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthorizedError();
  return user;
}

/**
 * Server-controlled admin allowlist. Admin access requires BOTH the DB role
 * `ADMIN` *and* the account's email appearing in the ADMIN_EMAILS env var
 * (comma-separated, case-insensitive). This is defense-in-depth: no signup,
 * API, or UI can ever grant admin — the only way in is an email the operator
 * placed on the server's allowlist. If ADMIN_EMAILS is empty/unset, NO ONE is
 * admin (fails closed), so a misconfigured deploy can't accidentally expose it.
 */
export function adminEmailAllowlist(): Set<string> {
  const raw = process.env.ADMIN_EMAILS ?? "";
  return new Set(
    raw
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isAdmin(user: Pick<SessionUser, "role" | "email"> | null): boolean {
  if (!user || user.role !== "ADMIN") return false;
  const allow = adminEmailAllowlist();
  if (allow.size === 0) return false; // fail closed
  return allow.has(user.email.trim().toLowerCase());
}

/**
 * Thrown by requireAdmin(). Deliberately shaped as a 404 so admin surfaces are
 * INVISIBLE — a non-admin can't even tell the admin area exists (no 403 that
 * would confirm it). Route handlers translate this to a 404 envelope; pages
 * call Next's notFound().
 */
export class NotFoundError extends Error {
  readonly status = 404;
  constructor(message = "Not found") {
    super(message);
    this.name = "NotFoundError";
  }
}

/**
 * Gate for all admin routes/pages. Returns the admin user, or throws
 * NotFoundError for everyone else (unauthenticated, non-admin, or an ADMIN
 * whose email isn't on the server allowlist). Callers render a 404 — the
 * admin area never reveals itself.
 */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!isAdmin(user)) throw new NotFoundError();
  return user as SessionUser;
}

// ---------------------------------------------------------------------------
// Marketing-team allowlist
// ---------------------------------------------------------------------------

/**
 * Marketing email allowlist. Marketing access is granted to any authenticated
 * user whose email appears in this list — they do NOT need role ADMIN.
 *
 * Sources (checked in order):
 *   1. DB `AppConfig` row with key `marketing_emails` (comma-separated)
 *   2. `MARKETING_EMAILS` env var (comma-separated, fallback)
 *
 * If both are empty / unset, no one has marketing access (fails closed).
 * The DB source lets admins manage the list from the UI without a redeploy.
 */
let _marketingCache: { emails: Set<string>; ts: number } | null = null;
const MARKETING_CACHE_TTL = 60_000; // 1 min

export async function marketingEmailAllowlist(): Promise<Set<string>> {
  const now = Date.now();
  if (_marketingCache && now - _marketingCache.ts < MARKETING_CACHE_TTL) {
    return _marketingCache.emails;
  }

  // 1. Try DB
  let raw = "";
  try {
    const row = await db.appConfig.findUnique({
      where: { key: "marketing_emails" },
      select: { value: true },
    });
    if (row?.value) raw = row.value;
  } catch {
    // Table may not exist yet during first deploy — fall through to env
  }

  // 2. Fallback to env
  if (!raw) raw = process.env.MARKETING_EMAILS ?? "";

  const emails = new Set(
    raw
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );

  _marketingCache = { emails, ts: now };
  return emails;
}

/** Call after updating marketing emails in the DB to bust the in-memory cache. */
export function clearMarketingCache(): void {
  _marketingCache = null;
}

/**
 * Returns true if the user's email is on the marketing allowlist.
 * Marketing users are regular USER accounts — no ADMIN role required.
 */
export async function isMarketing(
  user: Pick<SessionUser, "email"> | null,
): Promise<boolean> {
  if (!user) return false;
  const allow = await marketingEmailAllowlist();
  if (allow.size === 0) return false; // fail closed
  return allow.has(user.email.trim().toLowerCase());
}

/** True if the user is a full admin OR a marketing-team member. */
export async function isAdminOrMarketing(
  user: Pick<SessionUser, "role" | "email"> | null,
): Promise<boolean> {
  if (!user) return false;
  if (isAdmin(user)) return true;
  return isMarketing(user);
}

/**
 * Gate for marketing-accessible routes. Returns the user if they are
 * a full admin OR on the marketing allowlist. Throws NotFoundError for
 * everyone else — same invisibility behaviour as requireAdmin().
 */
export async function requireAdminOrMarketing(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!(await isAdminOrMarketing(user))) throw new NotFoundError();
  return user as SessionUser;
}
