/**
 * POST /api/admin/feedback/read-all — mark all feedback as read (clears the
 * admin unread badge). Admin-only (404 for everyone else).
 */
import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok } from "@/lib/api";

export async function POST() {
  try {
    await requireAdmin();
    const { count } = await db.feedback.updateMany({
      where: { readAt: null },
      data: { readAt: new Date() },
    });
    return ok({ marked: count });
  } catch (err) {
    return handleRouteError(err);
  }
}
