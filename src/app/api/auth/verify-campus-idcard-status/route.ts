/**
 * GET /api/auth/verify-campus-idcard-status — check ID card verification status.
 *
 * Returns the current status of the user's verification request, including
 * AI scan results and rejection reason if applicable.
 */
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, handleRouteError, ok } from "@/lib/api";

export async function GET() {
  try {
    const user = await requireUser();

    if (!user.campusId) {
      return badRequest("No campus assigned.");
    }

    const request = await db.campusVerificationRequest.findUnique({
      where: {
        userId_campusId: { userId: user.id, campusId: user.campusId },
      },
      select: {
        status: true,
        barcodeMatch: true,
        aiCollegeMatch: true,
        aiConfidence: true,
        rejectionReason: true,
        createdAt: true,
        reviewedAt: true,
      },
    });

    if (!request) {
      return ok({ status: null, message: "No verification request found." });
    }

    return ok({
      status: request.status,
      barcodeMatch: request.barcodeMatch,
      aiCollegeMatch: request.aiCollegeMatch,
      aiConfidence: request.aiConfidence,
      rejectionReason: request.rejectionReason,
      submittedAt: request.createdAt,
      reviewedAt: request.reviewedAt,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
