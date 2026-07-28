/**
 * PATCH /api/admin/approvals/:id — approve or reject a single item.
 *
 * Body: { action: "approve" } or { action: "reject", note: "reason..." }
 *
 * Approve: sets status to ACTIVE, sets reviewedAt, fires new-item alerts.
 * Reject: sets status to REJECTED, sets approvalNote + reviewedAt,
 *         creates a notification for the seller.
 */
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, notFound, ok, parseBody } from "@/lib/api";
import { alertUsersOfNewItem } from "@/lib/alerts";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve") }),
  z.object({
    action: z.literal("reject"),
    note: z.string().trim().min(1, "Rejection reason is required").max(500),
  }),
]);

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: RouteContext) {
  try {
    await requireAdmin();

    const { id } = await params;
    const parsed = await parseBody(req, actionSchema);
    if (parsed.error) return parsed.error;

    const item = await db.item.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        sellerId: true,
        title: true,
        campusId: true,
      },
    });
    if (!item) return notFound("Item not found");
    if (item.status !== "PENDING_APPROVAL") {
      return ok({ item: { id, status: item.status }, alreadyProcessed: true });
    }

    const { action } = parsed.data;

    if (action === "approve") {
      const updated = await db.item.update({
        where: { id },
        data: {
          status: "ACTIVE",
          reviewedAt: new Date(),
          approvalNote: null,
        },
        include: { images: { orderBy: { position: "asc" } } },
      });

      // Notify the seller
      await db.notification.create({
        data: {
          userId: item.sellerId,
          type: "SYSTEM",
          payload: {
            title: "Listing Approved ✅",
            body: `Your listing "${item.title}" is now live!`,
            itemId: item.id,
          },
        },
      });

      // Fire new-item alerts now that the item is live
      void alertUsersOfNewItem(updated).catch((err) =>
        console.error("[approvals] alert fanout failed:", err)
      );

      return ok({ item: { id, status: "ACTIVE" } });
    }

    // Reject
    const { note } = parsed.data;
    await db.item.update({
      where: { id },
      data: {
        status: "REJECTED",
        approvalNote: note,
        reviewedAt: new Date(),
      },
    });

    // Notify the seller of the rejection
    await db.notification.create({
      data: {
        userId: item.sellerId,
        type: "SYSTEM",
        payload: {
          title: "Listing Rejected",
          body: `Your listing "${item.title}" was not approved: ${note}`,
          itemId: item.id,
        },
      },
    });

    return ok({ item: { id, status: "REJECTED" } });
  } catch (err) {
    return handleRouteError(err);
  }
}
