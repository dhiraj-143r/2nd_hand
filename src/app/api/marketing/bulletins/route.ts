/**
 * GET /api/marketing/bulletins — fetch active bulletins for the logged-in user.
 *
 * Auth-gated: returns 401 if the user is not logged in. Returns bulletins
 * scoped to the user's campus plus global (campusId = null) bulletins.
 * Ordered by pinned desc, publishedAt desc.
 */
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok } from "@/lib/api";

export async function GET() {
  try {
    const user = await requireUser();
    const now = new Date();

    const bulletins = await db.bulletin.findMany({
      where: {
        active: true,
        publishedAt: { lte: now },
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: now } },
        ],
        // Campus scope: user's campus + global bulletins
        ...(user.campusId
          ? {
              AND: {
                OR: [
                  { campusId: null },
                  { campusId: user.campusId },
                ],
              },
            }
          : {}),
      },
      orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }],
      take: 20,
    });

    return ok({ bulletins });
  } catch (err) {
    return handleRouteError(err);
  }
}
