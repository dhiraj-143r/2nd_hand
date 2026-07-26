/**
 * GET /api/marketing/media — public endpoint for the promo carousel.
 * Returns active media ordered by position, optionally filtered by campus.
 */
import { db } from "@/lib/db";
import { handleRouteError, ok } from "@/lib/api";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const campusId = searchParams.get("campusId");

    const media = await db.marketingMedia.findMany({
      where: {
        active: true,
        OR: [{ campusId: null }, ...(campusId ? [{ campusId }] : [])],
      },
      orderBy: { position: "asc" },
      select: {
        id: true,
        title: true,
        mediaUrl: true,
        mediaType: true,
        linkUrl: true,
        linkLabel: true,
      },
    });

    return ok({ media });
  } catch (err) {
    return handleRouteError(err);
  }
}
