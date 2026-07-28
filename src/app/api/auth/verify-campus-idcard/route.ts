/**
 * POST /api/auth/verify-campus-idcard — submit an ID card for verification.
 *
 * Body: { idCardUrl: string, prn: string }
 *
 * Runs the dual-layer verification (barcode scan + OpenAI Vision), stores
 * results in CampusVerificationRequest, and if both layers pass, auto-approves
 * the user as campus-verified.
 */
import { z } from "zod";

import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, fail, handleRouteError, ok, parseBody, tooManyRequests } from "@/lib/api";
import { sharedRateLimiter } from "@/lib/rate-limit";
import { verifyIdCard } from "@/lib/id-verification";

/** 5 verification attempts / hour / user */
const verifyLimiter = sharedRateLimiter("id-verify", 5, 60 * 60_000);

const schema = z.object({
  idCardUrl: z.string().url("Please upload your ID card"),
  prn: z
    .string()
    .trim()
    .min(3, "PRN is too short")
    .max(30, "PRN is too long"),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();

    const rl = await verifyLimiter.limit(`id-verify:${user.id}`);
    if (!rl.success) return tooManyRequests(rl.retryAfterSeconds);

    if (!user.campusId) {
      return badRequest("Please select your campus first.");
    }

    // Check if already verified.
    if (user.campusVerified) {
      return ok({ message: "Your college ID is already verified." });
    }

    // Check that the campus uses ID_CARD mode.
    const campus = await db.campus.findUnique({
      where: { id: user.campusId },
      select: {
        requireVerificationToSell: true,
        verificationMode: true,
        name: true,
      },
    });
    if (!campus) return badRequest("Campus not found.");
    if (campus.verificationMode !== "ID_CARD") {
      return badRequest("This campus uses email verification, not ID card.");
    }

    const parsed = await parseBody(req, schema);
    if (parsed.error) return parsed.error;
    const { idCardUrl, prn } = parsed.data;

    // Check for existing pending request.
    const existing = await db.campusVerificationRequest.findUnique({
      where: { userId_campusId: { userId: user.id, campusId: user.campusId } },
      select: { status: true },
    });
    if (existing?.status === "PENDING") {
      return fail(
        409,
        "ALREADY_PENDING",
        "You already have a verification request under review."
      );
    }
    if (existing?.status === "AUTO_APPROVED" || existing?.status === "APPROVED") {
      // Edge case: already approved but user.campusVerified is false. Fix it.
      await db.user.update({
        where: { id: user.id },
        data: { campusVerified: true },
      });
      return ok({ message: "Your college ID is already verified." });
    }

    // Download the image for barcode scanning.
    let imageBuffer: Buffer;
    try {
      if (idCardUrl.startsWith("/uploads/")) {
        // Local dev: read from disk (public/uploads/...).
        const fs = await import("fs/promises");
        const path = await import("path");
        const localPath = path.join(process.cwd(), "public", idCardUrl);
        imageBuffer = Buffer.from(await fs.readFile(localPath));
      } else {
        const resp = await fetch(idCardUrl);
        imageBuffer = Buffer.from(await resp.arrayBuffer());
      }
    } catch {
      return badRequest("Could not read the uploaded ID card image.");
    }

    // Build a full URL for OpenAI vision (needs publicly accessible URL or
    // base64). For local dev, we use base64.
    let imageUrlForAI = idCardUrl;
    if (idCardUrl.startsWith("/")) {
      // Local upload path — convert to base64 data URL for OpenAI.
      const mimeType = idCardUrl.endsWith(".png")
        ? "image/png"
        : idCardUrl.endsWith(".webp")
          ? "image/webp"
          : "image/jpeg";
      imageUrlForAI = `data:${mimeType};base64,${imageBuffer.toString("base64")}`;
    }

    // Run dual-layer verification.
    const result = await verifyIdCard(
      imageBuffer,
      imageUrlForAI,
      prn,
      campus.name
    );

    // Map decision to status.
    const statusMap = {
      AUTO_APPROVE: "AUTO_APPROVED" as const,
      NEEDS_REVIEW: "PENDING" as const,
      AUTO_REJECT: "REJECTED" as const,
    };

    // Upsert the verification request (handles re-submissions after rejection).
    await db.campusVerificationRequest.upsert({
      where: {
        userId_campusId: { userId: user.id, campusId: user.campusId },
      },
      create: {
        userId: user.id,
        campusId: user.campusId,
        prn,
        idCardUrl,
        barcodeValue: result.barcodeValue,
        barcodeMatch: result.barcodeMatch,
        aiCollegeName: result.aiCollegeName,
        aiStudentName: result.aiStudentName,
        aiPrn: result.aiPrn,
        aiCollegeMatch: result.aiCollegeMatch,
        aiConfidence: result.aiConfidence,
        status: statusMap[result.decision],
        rejectionReason:
          result.decision === "AUTO_REJECT"
            ? "AI could not verify this as a valid college ID card. Please upload a clearer photo."
            : null,
      },
      update: {
        prn,
        idCardUrl,
        barcodeValue: result.barcodeValue,
        barcodeMatch: result.barcodeMatch,
        aiCollegeName: result.aiCollegeName,
        aiStudentName: result.aiStudentName,
        aiPrn: result.aiPrn,
        aiCollegeMatch: result.aiCollegeMatch,
        aiConfidence: result.aiConfidence,
        status: statusMap[result.decision],
        rejectionReason:
          result.decision === "AUTO_REJECT"
            ? "AI could not verify this as a valid college ID card. Please upload a clearer photo."
            : null,
        reviewedById: null,
        reviewedAt: null,
      },
    });

    // If auto-approved, mark user as verified.
    if (result.decision === "AUTO_APPROVE") {
      await db.user.update({
        where: { id: user.id },
        data: { campusVerified: true },
      });
    }

    // Response messages.
    const messages = {
      AUTO_APPROVE:
        "✅ Your Deogiri College ID has been verified! You can now sell items.",
      NEEDS_REVIEW:
        "Your ID card is under review. You'll be notified once approved — usually within a few hours.",
      AUTO_REJECT:
        "We couldn't verify this ID card. Please upload a clearer photo of your college ID.",
    };

    return ok({
      decision: result.decision,
      status: statusMap[result.decision],
      message: messages[result.decision],
      barcodeMatch: result.barcodeMatch,
      aiCollegeMatch: result.aiCollegeMatch,
      aiConfidence: result.aiConfidence,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
