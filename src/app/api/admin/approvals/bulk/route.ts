/**
 * POST /api/admin/approvals/bulk — bulk approve pending items.
 *
 * Body: { action: "approve_all", campusId?: string }
 *
 * Approves all PENDING_APPROVAL items, optionally scoped to a campus.
 * Returns the count of approved items. Does NOT fire individual new-item
 * alerts (too many); only creates in-app notifications for sellers.
 */
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok, parseBody } from "@/lib/api";

const bulkSchema = z.object({
  action: z.literal("approve_all"),
  campusId: z.string().min(1).optional(),
});

export async function POST(req: Request) {
  try {
    await requireAdmin();

    const parsed = await parseBody(req, bulkSchema);
    if (parsed.error) return parsed.error;

    const where: { status: "PENDING_APPROVAL"; campusId?: string } = {
      status: "PENDING_APPROVAL",
    };
    if (parsed.data.campusId) where.campusId = parsed.data.campusId;

    // Find all pending items first (for seller notifications)
    const pendingItems = await db.item.findMany({
      where,
      select: { id: true, sellerId: true, title: true },
    });

    if (pendingItems.length === 0) {
      return ok({ approved: 0 });
    }

    // Bulk update status
    await db.item.updateMany({
      where,
      data: {
        status: "ACTIVE",
        reviewedAt: new Date(),
        approvalNote: null,
      },
    });

    // Create notifications for each seller (batched)
    await db.notification.createMany({
      data: pendingItems.map((item) => ({
        userId: item.sellerId,
        type: "SYSTEM" as const,
        payload: {
          title: "Listing Approved ✅",
          body: `Your listing "${item.title}" is now live!`,
          itemId: item.id,
        },
      })),
    });

    return ok({ approved: pendingItems.length });
  } catch (err) {
    return handleRouteError(err);
  }
}
