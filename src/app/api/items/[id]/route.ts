/**
 * /api/items/:id
 *
 * GET    — public single item: ordered images + seller public profile.
 *          HIDDEN items 404 for everyone except the owner and admins.
 * PATCH  — owner only. Editable: title, description, priceRupees, category,
 *          condition, images (complete ordered list — server reconciles
 *          add/remove/reorder; removed local files deleted best-effort).
 * DELETE — owner OR admin (moderation). DB cascade removes images/favorites/
 *          etc; local image files deleted best-effort afterwards.
 */
import { getCurrentUser, requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  forbidden,
  handleRouteError,
  notFound,
  ok,
  parseBody,
} from "@/lib/api";
import { storage } from "@/lib/storage";
import { updateItemSchema } from "@/lib/validators/item";

type RouteContext = { params: Promise<{ id: string }> };

const SELLER_PUBLIC_SELECT = {
  id: true,
  name: true,
  hostel: true,
  avatarUrl: true,
  createdAt: true,
} as const;

export async function GET(_req: Request, { params }: RouteContext) {
  try {
    const { id } = await params;

    const item = await db.item.findUnique({
      where: { id },
      include: {
        images: { orderBy: { position: "asc" } },
        seller: { select: SELLER_PUBLIC_SELECT },
      },
    });
    if (!item) return notFound("Item not found");

    if (item.status === "HIDDEN") {
      const viewer = await getCurrentUser();
      const canSee = viewer && (viewer.id === item.sellerId || viewer.role === "ADMIN");
      // 404 (not 403) so hidden listings don't leak their existence.
      if (!canSee) return notFound("Item not found");
    }

    return ok({ item });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(req: Request, { params }: RouteContext) {
  try {
    const user = await requireUser();
    const { id } = await params;

    const existing = await db.item.findUnique({
      where: { id },
      include: { images: { orderBy: { position: "asc" } } },
    });
    if (!existing) return notFound("Item not found");
    if (existing.sellerId !== user.id) {
      return forbidden("Only the seller can edit this listing");
    }
    if (existing.status === "HIDDEN" && user.role !== "ADMIN") {
      return forbidden(
        "This listing was hidden by moderation and can no longer be edited",
        "ITEM_HIDDEN"
      );
    }

    const parsed = await parseBody(req, updateItemSchema);
    if (parsed.error) return parsed.error;
    const { images, ...fields } = parsed.data;

    const item = await db.$transaction(async (tx) => {
      if (images) {
        // Full replacement keeps the contract simple: the client sends the
        // desired ordered list; we rebuild rows so position === array index.
        await tx.itemImage.deleteMany({ where: { itemId: id } });
        await tx.itemImage.createMany({
          data: images.map((url, position) => ({ itemId: id, url, position })),
        });
      }

      // If the item was rejected, resubmit for approval on edit.
      const statusUpdate: Record<string, unknown> = { ...fields };
      if (existing.status === "REJECTED") {
        statusUpdate.status = "PENDING_APPROVAL";
        statusUpdate.approvalNote = null;
        statusUpdate.reviewedAt = null;
      }

      return tx.item.update({
        where: { id },
        data: statusUpdate,
        include: { images: { orderBy: { position: "asc" } } },
      });
    });

    // Best-effort local-file cleanup for images dropped from the listing.
    if (images) {
      const kept = new Set(images);
      await Promise.all(
        existing.images
          .filter((img) => !kept.has(img.url))
          .map((img) => storage.remove(img.url))
      );
    }

    return ok({ item });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(_req: Request, { params }: RouteContext) {
  try {
    const user = await requireUser();
    const { id } = await params;

    const existing = await db.item.findUnique({
      where: { id },
      select: { sellerId: true, images: { select: { url: true } } },
    });
    if (!existing) return notFound("Item not found");
    if (existing.sellerId !== user.id && user.role !== "ADMIN") {
      return forbidden("Only the seller can delete this listing");
    }

    await db.item.delete({ where: { id } }); // cascades ItemImage rows

    // Best-effort file cleanup after the row is gone.
    await Promise.all(existing.images.map((img) => storage.remove(img.url)));

    return ok({ deleted: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
