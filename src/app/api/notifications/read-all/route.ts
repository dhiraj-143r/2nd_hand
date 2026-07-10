/**
 * POST /api/notifications/read-all — mark every unread notification read.
 * Idempotent; returns { updated }.
 */
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok } from "@/lib/api";

export async function POST() {
  try {
    const user = await requireUser();
    const result = await db.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return ok({ updated: result.count });
  } catch (err) {
    return handleRouteError(err);
  }
}
