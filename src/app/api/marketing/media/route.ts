/**
 * GET /api/marketing/media — public endpoint for the promo carousel.
 * Returns active, scheduled media ordered by position.
 * Filters by: active flag, startsAt <= now, expiresAt > now (or null),
 * and optional campus targeting.
 */
import { db } from "@/lib/db";
import { handleRouteError, ok } from "@/lib/api";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const campusId = searchParams.get("campusId");
    const now = new Date();

    const media = await db.marketingMedia.findMany({
      where: {
        active: true,
        startsAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        AND: [
          {
            OR: [
              { campusId: null },
              ...(campusId ? [{ campusId }] : []),
            ],
          },
        ],
      },
      orderBy: { position: "asc" },
      select: {
        id: true,
        title: true,
        mediaUrl: true,
        mediaType: true,
        linkUrl: true,
        linkLabel: true,
        allowFullscreen: true,
        maxViewsPerUser: true,
        displayDurationMs: true,
        targetAudience: true,
      },
    });

    return ok({ media });
  } catch (err) {
    return handleRouteError(err);
  }
}
