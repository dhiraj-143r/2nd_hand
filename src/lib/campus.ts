/**
 * Campus (multi-tenant) helpers — the single source of truth for:
 *   - which campuses exist and their allowed email domains
 *   - matching a signup email to the campus the user claims
 *   - resolving which campuses' items a viewer may browse (admin-controlled
 *     visibility: own campus always + any campuses the admin linked)
 *
 * Every read is cheap and can be cached later; kept simple for now.
 */
import { db } from "@/lib/db";

export interface PublicCampus {
  id: string;
  name: string;
  slug: string;
}

/** Active campuses for the signup picker (public, minimal fields). */
export async function listActiveCampuses(): Promise<PublicCampus[]> {
  const rows = await db.campus.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, slug: true },
  });
  return rows;
}

function normalizeDomain(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at === -1) return null;
  return email.slice(at + 1).trim().toLowerCase();
}

/**
 * Validate that `email` belongs to `campusId` and the campus is active.
 * Returns the campus name on success, or an error reason.
 */
export async function validateEmailForCampus(
  campusId: string,
  email: string
): Promise<
  | { ok: true; campusName: string }
  | { ok: false; reason: "CAMPUS_NOT_FOUND" | "DOMAIN_MISMATCH" }
> {
  const campus = await db.campus.findFirst({
    where: { id: campusId, active: true },
    select: { name: true, emailDomains: true },
  });
  if (!campus) return { ok: false, reason: "CAMPUS_NOT_FOUND" };

  const domain = normalizeDomain(email);
  const allowed = campus.emailDomains.map((d) => d.trim().toLowerCase());
  if (!domain || !allowed.includes(domain)) {
    return { ok: false, reason: "DOMAIN_MISMATCH" };
  }
  return { ok: true, campusName: campus.name };
}

/**
 * The set of campus IDs whose items a member of `campusId` may browse:
 * always their own campus, plus any campuses the admin linked via
 * `visibleCampusIds`. Returns null when the user has no campus (legacy),
 * meaning "no campus scoping" — callers treat null as unrestricted.
 */
export async function resolveVisibleCampusIds(
  campusId: string | null | undefined
): Promise<string[] | null> {
  if (!campusId) return null;
  const campus = await db.campus.findUnique({
    where: { id: campusId },
    select: { id: true, visibleCampusIds: true },
  });
  if (!campus) return null;
  return Array.from(new Set([campus.id, ...campus.visibleCampusIds]));
}
