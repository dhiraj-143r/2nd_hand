/**
 * PATCH /api/admin/verifications/:id — approve, reject, or revoke a
 * campus verification request.
 *
 * Body: { action: "approve" | "reject" | "revoke", reason?: string }
 * Admin-only.
 */
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, handleRouteError, notFound, ok, parseBody } from "@/lib/api";

const schema = z.object({
  action: z.enum(["approve", "reject", "revoke"]),
  reason: z.string().trim().max(500).optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: RouteContext) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;

    const parsed = await parseBody(req, schema);
    if (parsed.error) return parsed.error;
    const { action, reason } = parsed.data;

    const request = await db.campusVerificationRequest.findUnique({
      where: { id },
      select: { id: true, userId: true, status: true },
    });
    if (!request) return notFound("Verification request not found");

    if (action === "approve") {
      // Approve — mark request + user as verified.
      await db.$transaction([
        db.campusVerificationRequest.update({
          where: { id },
          data: {
            status: "APPROVED",
            rejectionReason: null,
            reviewedById: admin.id,
            reviewedAt: new Date(),
          },
        }),
        db.user.update({
          where: { id: request.userId },
          data: { campusVerified: true },
        }),
      ]);
    } else if (action === "reject") {
      if (!reason) return badRequest("Please provide a rejection reason.");
      await db.campusVerificationRequest.update({
        where: { id },
        data: {
          status: "REJECTED",
          rejectionReason: reason,
          reviewedById: admin.id,
          reviewedAt: new Date(),
        },
      });
      // Also un-verify the user if they were previously auto-approved.
      await db.user.update({
        where: { id: request.userId },
        data: { campusVerified: false },
      });
    } else if (action === "revoke") {
      // Revoke an auto-approval or manual approval.
      await db.$transaction([
        db.campusVerificationRequest.update({
          where: { id },
          data: {
            status: "REJECTED",
            rejectionReason: reason || "Verification revoked by admin.",
            reviewedById: admin.id,
            reviewedAt: new Date(),
          },
        }),
        db.user.update({
          where: { id: request.userId },
          data: { campusVerified: false },
        }),
      ]);
    }

    return ok({ success: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
