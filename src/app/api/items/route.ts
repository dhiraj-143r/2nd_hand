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
import { fail, handleRouteError, ok, parseBody, tooManyRequests } from "@/lib/api";
import { sharedRateLimiter } from "@/lib/rate-limit";
import { createItemSchema } from "@/lib/validators/item";
import { searchItems } from "@/lib/items-query";

/** 10 new listings / hour / user */
const createItemLimiter = sharedRateLimiter("create-item", 10, 60 * 60_000);

export async function POST(req: Request) {
  try {
    const user = await requireUser();

    const rl = await createItemLimiter.limit(`create-item:${user.id}`);
    if (!rl.success) return tooManyRequests(rl.retryAfterSeconds);

    // Campus verification gate: if the user's campus requires verification
    // and the user hasn't verified, block item creation.
    if (user.campusId && !user.campusVerified) {
      const campus = await db.campus.findUnique({
        where: { id: user.campusId },
        select: { requireVerificationToSell: true, verificationMode: true },
      });
      if (campus?.requireVerificationToSell) {
        const message =
          campus.verificationMode === "ID_CARD"
            ? "Please upload your college ID card for verification before posting items."
            : "Please verify your college email before posting items.";
        return fail(403, "CAMPUS_NOT_VERIFIED", message);
      }
    }

    const parsed = await parseBody(req, createItemSchema);
    if (parsed.error) return parsed.error;
    const { title, description, price, category, condition, images, videoUrl } =
      parsed.data;

    // Determine if this listing needs admin approval before going live.
    let needsApproval = false;
    if (user.campusId) {
      const campusSettings = await db.campus.findUnique({
        where: { id: user.campusId },
        select: { requireApprovalToList: true },
      });
      if (campusSettings?.requireApprovalToList) needsApproval = true;
    }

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
        status: needsApproval ? "PENDING_APPROVAL" : "ACTIVE",
        images: {
          create: images.map((url, position) => ({ url, position })),
        },
      },
      include: { images: { orderBy: { position: "asc" } } },
    });

    // Fire-and-forget: alert opted-in users. Never blocks or fails publish.
    // Skip alerts for items that are pending approval — they aren't live yet.
    if (!needsApproval) {
      void alertUsersOfNewItem(item).catch((err) =>
        console.error("[items] new-item alert fanout failed:", err)
      );
    }

    return ok({ item, pendingApproval: needsApproval }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}

/**
 * GET /api/items — search/list active items.
 * Query params: q, take, category
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() || undefined;
    const takeParam = searchParams.get("take");
    const take = takeParam ? Math.min(parseInt(takeParam, 10) || 10, 50) : 10;
    const categoryParam = searchParams.get("category");
    const category = categoryParam ? (categoryParam as any) : undefined;

    const result = await searchItems({
      q,
      take,
      category,
      activeOnly: true,
    });

    return ok({ items: result.items, nextCursor: result.nextCursor });
  } catch (err) {
    return handleRouteError(err);
  }
}

