/**
 * GET /api/admin/approvals — list items pending admin approval.
 *
 * Query params:
 *   - campus: optional campus ID to filter by
 *
 * Returns items with PENDING_APPROVAL status, newest first,
 * with seller info, campus, and cover image.
 */
import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok } from "@/lib/api";

export async function GET(req: Request) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(req.url);
    const campusId = searchParams.get("campus") || undefined;

    const where: { status: "PENDING_APPROVAL"; campusId?: string } = {
      status: "PENDING_APPROVAL",
    };
    if (campusId) where.campusId = campusId;

    const items = await db.item.findMany({
      where,
      orderBy: { createdAt: "asc" }, // oldest first — FIFO
      include: {
        seller: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        campus: {
          select: {
            id: true,
            name: true,
          },
        },
        images: {
          orderBy: { position: "asc" },
          take: 1,
          select: { url: true },
        },
      },
    });

    return ok({ items });
  } catch (err) {
    return handleRouteError(err);
  }
}
