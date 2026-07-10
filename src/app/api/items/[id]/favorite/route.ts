/**
 * POST /api/items/:id/favorite — toggle the viewer's favorite on an item.
 *
 * Returns { favorited, count } (server truth — clients reconcile their
 * optimistic state against it). Rules:
 *   - own item        → 400
 *   - missing/HIDDEN  → 404 (moderation state must not leak)
 *   - 30 toggles/min per user
 *   - seller gets an ITEM_FAVORITED notification on favorite (not unfavorite)
 */
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, handleRouteError, notFound, ok, tooManyRequests } from "@/lib/api";
import { notifyItemFavorited } from "@/lib/notifications";
import { sharedRateLimiter } from "@/lib/rate-limit";

const favoriteLimiter = sharedRateLimiter("favorite-toggle", 30, 60_000);

type RouteContext = { params: Promise<{ id: string }> };

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "P2002"
  );
}

export async function POST(_req: Request, { params }: RouteContext) {
  try {
    const user = await requireUser();
    const { id: itemId } = await params;

    const limit = await favoriteLimiter.limit(user.id);
    if (!limit.success) return tooManyRequests(limit.retryAfterSeconds);

    const item = await db.item.findUnique({
      where: { id: itemId },
      select: { id: true, title: true, status: true, sellerId: true },
    });
    if (!item || item.status === "HIDDEN") return notFound("Item not found");
    if (item.sellerId === user.id) {
      return badRequest("You can't favorite your own listing");
    }

    const key = { userId_itemId: { userId: user.id, itemId } };
    const existing = await db.favorite.findUnique({ where: key });

    let favorited: boolean;
    if (existing) {
      await db.favorite.delete({ where: key }).catch(() => {
        // Already gone (double-click race) — the end state is what matters.
      });
      favorited = false;
    } else {
      try {
        await db.favorite.create({ data: { userId: user.id, itemId } });
      } catch (err) {
        if (!isUniqueViolation(err)) throw err; // concurrent create: still favorited
      }
      favorited = true;

      // Best-effort — never fail the toggle over a notification.
      try {
        await notifyItemFavorited(item.sellerId, {
          itemId: item.id,
          itemTitle: item.title,
          byName: user.name,
        });
      } catch (err) {
        console.error("[favorites] failed to notify seller:", err);
      }
    }

    const count = await db.favorite.count({ where: { itemId } });
    return ok({ favorited, count });
  } catch (err) {
    return handleRouteError(err);
  }
}
