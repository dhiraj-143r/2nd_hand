/**
 * GET /api/me/favorites — the viewer's favorited item ids.
 *
 * Powers client-side heart hydration: item grids are server-rendered from the
 * shared (viewer-agnostic) query layer, so cards fetch this once per page
 * load to know which hearts start filled. Ids only — deliberately tiny.
 */
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok } from "@/lib/api";

export async function GET() {
  try {
    // Guests get an empty list with a 200 — this fires on every item grid
    // for everyone, and a 401 would just pollute the browser console.
    const user = await getCurrentUser();
    if (!user) return ok({ itemIds: [] });

    const favorites = await db.favorite.findMany({
      where: { userId: user.id },
      select: { itemId: true },
    });
    return ok({ itemIds: favorites.map((f) => f.itemId) });
  } catch (err) {
    return handleRouteError(err);
  }
}
