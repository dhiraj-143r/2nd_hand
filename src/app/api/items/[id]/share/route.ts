/**
 * POST /api/items/:id/share — record that a listing's share link was used
 * (Web Share sheet opened or link copied on the client).
 *
 * Intentionally UNAUTHENTICATED: guests share links too. Increments
 * Item.shareCount for a light admin "items shared" metric. Best-effort and
 * non-fatal — a missing/hidden item or a rate-limit trip returns 200 with
 * { shared: false } rather than erroring, so the client's fire-and-forget call
 * never surfaces noise to the user.
 *
 * Lightly rate limited per IP (60/min) so the counter can't be trivially spammed.
 */
import { db } from "@/lib/db";
import { handleRouteError, ok } from "@/lib/api";
import { clientIp, sharedRateLimiter } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ id: string }> };

/** 60 share pings / minute / IP. */
const shareLimiter = sharedRateLimiter("item-share", 60, 60_000);

export async function POST(req: Request, { params }: RouteContext) {
  try {
    const { id } = await params;

    const rl = await shareLimiter.limit(`item-share:${clientIp(req)}`);
    if (!rl.success) return ok({ shared: false });

    const item = await db.item.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!item || item.status === "HIDDEN") return ok({ shared: false });

    await db.item.update({
      where: { id },
      data: { shareCount: { increment: 1 } },
    });

    return ok({ shared: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
