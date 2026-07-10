/**
 * GET /api/notifications — the viewer's latest 30 notifications plus their
 * total unread count (for the navbar bell).
 */
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok } from "@/lib/api";

const LATEST = 30;

export async function GET() {
  try {
    const user = await requireUser();

    const [notifications, unreadCount] = await Promise.all([
      db.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: LATEST,
        select: {
          id: true,
          type: true,
          payload: true,
          readAt: true,
          createdAt: true,
        },
      }),
      db.notification.count({ where: { userId: user.id, readAt: null } }),
    ]);

    return ok({
      notifications: notifications.map((n) => ({
        ...n,
        readAt: n.readAt?.toISOString() ?? null,
        createdAt: n.createdAt.toISOString(),
      })),
      unreadCount,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
