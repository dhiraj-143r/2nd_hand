/**
 * POST /api/auth/verify-campus-email — initiate college email verification.
 *
 * Used in the delayed seller verification flow. The user submits their college
 * email, we validate it belongs to their campus, then send an OTP.
 */
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, handleRouteError, ok, parseBody, tooManyRequests } from "@/lib/api";
import { validateEmailForCampus } from "@/lib/campus";
import { createVerificationOtp } from "@/lib/auth/tokens";
import { sendOtpEmail } from "@/lib/email";
import { clientIp, resendVerificationLimiter } from "@/lib/rate-limit";

const schema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ message: "Enter a valid email address" }))
    .pipe(z.string().max(254, "Email is too long")),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();

    const rl = await resendVerificationLimiter.limit(
      `campus-verify:${clientIp(req)}`
    );
    if (!rl.success) return tooManyRequests(rl.retryAfterSeconds);

    const parsed = await parseBody(req, schema);
    if (parsed.error) return parsed.error;

    if (!user.campusId) {
      return badRequest("Please select your campus first.");
    }

    // Check if user is already campus-verified.
    const fullUser = await db.user.findUnique({
      where: { id: user.id },
      select: { campusVerified: true },
    });
    if (fullUser?.campusVerified) {
      return ok({ message: "Your college email is already verified." });
    }

    // Validate the email domain matches the campus.
    const campusCheck = await validateEmailForCampus(
      user.campusId,
      parsed.data.email
    );
    if (!campusCheck.ok) {
      const campus = await db.campus.findUnique({
        where: { id: user.campusId },
        select: { name: true },
      });
      const message = campus
        ? `Use your ${campus.name} college email`
        : "Use your college email address";
      return badRequest(message, { email: message });
    }

    // Check if this college email is already used by another verified user.
    const taken = await db.user.findFirst({
      where: {
        campusEmail: parsed.data.email,
        campusVerified: true,
        id: { not: user.id },
      },
      select: { id: true },
    });
    if (taken) {
      return badRequest(
        "This college email is already verified on another account.",
        { email: "This college email is already in use" }
      );
    }

    // Create OTP and send it.
    const code = await createVerificationOtp(user.id);
    await sendOtpEmail(parsed.data.email, code);

    // Temporarily store the campus email so we know what to verify.
    await db.user.update({
      where: { id: user.id },
      data: { campusEmail: parsed.data.email },
    });

    return ok({
      message: "Verification code sent to your college email.",
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
