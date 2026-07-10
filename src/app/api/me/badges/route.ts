/**
 * GET /api/me/badges — unread counters for the navbar / bottom-nav badges.
 *
 * { chats: <unread incoming messages>, notifications: <unread notifications> }
 * Cheap by design (two indexed counts) — the badge components re-fetch it on
 * every client-side navigation.
 */
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok } from "@/lib/api";
import { countUnreadMessages } from "@/lib/conversations";

export async function GET() {
  try {
    // Guests get zeros with a 200 — this fires on every page for everyone,
    // and a 401 would just pollute the browser console.
    const user = await getCurrentUser();
    if (!user) return ok({ chats: 0, notifications: 0 });

    const [chats, notifications] = await Promise.all([
      countUnreadMessages(user.id),
      db.notification.count({ where: { userId: user.id, readAt: null } }),
    ]);
    return ok({ chats, notifications });
  } catch (err) {
    return handleRouteError(err);
  }
}
