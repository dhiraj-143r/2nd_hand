/**
 * POST /api/items — create a listing.
 *
 * Body: { title, description, priceRupees, category, condition, images[] }
 * (`priceRupees` is whole rupees; stored as paise). Images must be URLs
 * previously returned by POST /api/uploads. Item + ItemImage rows are
 * created atomically (nested create = single transaction).
 */
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { alertUsersOfNewItem } from "@/lib/alerts";
import { handleRouteError, ok, parseBody, tooManyRequests } from "@/lib/api";
import { sharedRateLimiter } from "@/lib/rate-limit";
import { createItemSchema } from "@/lib/validators/item";

/** 10 new listings / hour / user */
const createItemLimiter = sharedRateLimiter("create-item", 10, 60 * 60_000);

export async function POST(req: Request) {
  try {
    const user = await requireUser();

    const rl = await createItemLimiter.limit(`create-item:${user.id}`);
    if (!rl.success) return tooManyRequests(rl.retryAfterSeconds);

    const parsed = await parseBody(req, createItemSchema);
    if (parsed.error) return parsed.error;
    const { title, description, price, category, condition, images, videoUrl } =
      parsed.data;

    const item = await db.item.create({
      data: {
        sellerId: user.id,
        // New listings belong to the seller's campus (null for legacy sellers
        // predating campuses).
        campusId: user.campusId,
        title,
        description,
        price,
        category,
        condition,
        videoUrl: videoUrl ?? null,
        images: {
          create: images.map((url, position) => ({ url, position })),
        },
      },
      include: { images: { orderBy: { position: "asc" } } },
    });

    // Fire-and-forget: alert opted-in users. Never blocks or fails publish.
    void alertUsersOfNewItem(item).catch((err) =>
      console.error("[items] new-item alert fanout failed:", err)
    );

    return ok({ item }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
