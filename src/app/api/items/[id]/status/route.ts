/**
 * PATCH /api/items/:id/status — seller-driven lifecycle.
 *
 * Body: { status: "ACTIVE" | "RESERVED" | "SOLD" }.
 * Any transition between the three is allowed (un-selling included — sellers
 * make mistakes). SOLD sets `soldAt`; leaving SOLD clears it. HIDDEN items
 * (moderation takedown) cannot be transitioned by the seller.
 */
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { forbidden, handleRouteError, notFound, ok, parseBody } from "@/lib/api";
import { notifyFavoritersItemSold } from "@/lib/notifications";
import { updateItemStatusSchema } from "@/lib/validators/item";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: RouteContext) {
  try {
    const user = await requireUser();
    const { id } = await params;

    const existing = await db.item.findUnique({
      where: { id },
      select: { sellerId: true, status: true },
    });
    if (!existing) return notFound("Item not found");
    if (existing.sellerId !== user.id) {
      return forbidden("Only the seller can change this listing's status");
    }
    if (existing.status === "HIDDEN" && user.role !== "ADMIN") {
      return forbidden(
        "This listing was hidden by moderation and cannot be re-listed",
        "ITEM_HIDDEN"
      );
    }

    const parsed = await parseBody(req, updateItemStatusSchema);
    if (parsed.error) return parsed.error;
    const { status } = parsed.data;

    const item = await db.item.update({
      where: { id },
      data: {
        status,
        soldAt: status === "SOLD" ? new Date() : null,
      },
      include: { images: { orderBy: { position: "asc" } } },
    });

    // Notification hook: on the transition into SOLD, tell everyone who
    // favorited this item. Best-effort — never fails the status change.
    if (status === "SOLD" && existing.status !== "SOLD") {
      await notifyFavoritersItemSold(id).catch((err) =>
        console.error("[items] failed to notify favoriters of sale:", err)
      );
    }

    return ok({ item });
  } catch (err) {
    return handleRouteError(err);
  }
}
