/**
 * POST /api/auth/verify-campus-otp — verify the campus email OTP.
 *
 * Consumes the OTP and marks the user as campus-verified. After this,
 * the user can sell on campuses that require verification.
 */
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, fail, handleRouteError, ok, parseBody, tooManyRequests } from "@/lib/api";
import { verifyAndConsumeOtp } from "@/lib/auth/tokens";
import { clientIp, otpVerifyLimiter } from "@/lib/rate-limit";

const schema = z.object({
  otp: z
    .string()
    .trim()
    .length(6, "Code must be 6 digits")
    .regex(/^\d{6}$/, "Code must be 6 digits"),
});

const OTP_ERROR_MESSAGES: Record<string, string> = {
  no_active_code: "No active verification code. Please request a new one.",
  expired: "This code has expired. Please request a new one.",
  too_many_attempts: "Too many wrong attempts. Please request a new code.",
  wrong_code: "Wrong code. Please check and try again.",
};

export async function POST(req: Request) {
  try {
    const user = await requireUser();

    const rl = await otpVerifyLimiter.limit(`campus-otp:${clientIp(req)}`);
    if (!rl.success) return tooManyRequests(rl.retryAfterSeconds);

    const parsed = await parseBody(req, schema);
    if (parsed.error) return parsed.error;

    // Check if already verified.
    const fullUser = await db.user.findUnique({
      where: { id: user.id },
      select: { campusVerified: true, campusEmail: true },
    });
    if (fullUser?.campusVerified) {
      return ok({ message: "Your college email is already verified." });
    }
    if (!fullUser?.campusEmail) {
      return badRequest("Please enter your college email first.");
    }

    const result = await verifyAndConsumeOtp(user.id, parsed.data.otp);

    if (!result.ok) {
      const message =
        OTP_ERROR_MESSAGES[result.reason] ?? "Verification failed.";
      const extra =
        result.attemptsRemaining > 0
          ? ` ${result.attemptsRemaining} attempt${result.attemptsRemaining === 1 ? "" : "s"} remaining.`
          : "";
      return fail(400, "OTP_FAILED", message + extra);
    }

    // Success — mark as campus-verified.
    await db.user.update({
      where: { id: user.id },
      data: { campusVerified: true },
    });

    return ok({ message: "College email verified! You can now sell items." });
  } catch (err) {
    return handleRouteError(err);
  }
}
