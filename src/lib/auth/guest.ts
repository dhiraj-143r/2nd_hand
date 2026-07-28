/**
 * Server-side helper to read the guest campus cookie.
 * Used by pages/server actions to scope item queries for unauthenticated visitors.
 */
import { cookies } from "next/headers";
import { GUEST_CAMPUS_COOKIE } from "@/lib/auth/cookies";

export async function getGuestCampusId(): Promise<string | null> {
  const store = await cookies();
  return store.get(GUEST_CAMPUS_COOKIE)?.value ?? null;
}
