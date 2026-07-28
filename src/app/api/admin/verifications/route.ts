/**
 * GET /api/admin/verifications — list campus verification requests.
 *
 * Query params: status (PENDING|AUTO_APPROVED|APPROVED|REJECTED), campusId
 * Admin-only.
 */
import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok } from "@/lib/api";
import type { VerificationRequestStatus } from "@prisma/client";

export async function GET(req: Request) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") as VerificationRequestStatus | null;
    const campusId = searchParams.get("campusId");

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (campusId) where.campusId = campusId;

    const requests = await db.campusVerificationRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        prn: true,
        idCardUrl: true,
        barcodeValue: true,
        barcodeMatch: true,
        aiCollegeName: true,
        aiStudentName: true,
        aiPrn: true,
        aiCollegeMatch: true,
        aiConfidence: true,
        status: true,
        rejectionReason: true,
        reviewedAt: true,
        createdAt: true,
        user: {
          select: { id: true, name: true, email: true },
        },
        campus: {
          select: { id: true, name: true, slug: true },
        },
      },
    });

    // Counts for the filter badges.
    const counts = await db.campusVerificationRequest.groupBy({
      by: ["status"],
      _count: true,
    });
    const statusCounts: Record<string, number> = {};
    for (const c of counts) {
      statusCounts[c.status] = c._count;
    }

    return ok({ requests, statusCounts });
  } catch (err) {
    return handleRouteError(err);
  }
}
