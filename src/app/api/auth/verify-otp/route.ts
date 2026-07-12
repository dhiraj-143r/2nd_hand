import { z } from "zod";
import { db } from "@/lib/db";
import { fail, handleRouteError, ok, parseBody, tooManyRequests } from "@/lib/api";
import { verifyAndConsumeOtp } from "@/lib/auth/tokens";
import { clientIp, otpVerifyLimiter } from "@/lib/rate-limit";

const verifyOtpSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  otp: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

/** One generic failure shape for unknown-email and wrong-code. */
const invalidCode = (attemptsRemaining?: number) =>
  fail(
    400,
    "INVALID_OTP",
    attemptsRemaining !== undefined
      ? `Incorrect code. ${attemptsRemaining} attempt${attemptsRemaining === 1 ? "" : "s"} remaining.`
      : "Incorrect code."
  );

const codeExpired = () =>
  fail(
    400,
    "OTP_EXPIRED",
    "That code is no longer valid. Request a new one and try again."
  );

export async function POST(req: Request) {
  try {
    const rl = await otpVerifyLimiter.limit(`verify-otp:${clientIp(req)}`);
    if (!rl.success) return tooManyRequests(rl.retryAfterSeconds);

    const parsed = await parseBody(req, verifyOtpSchema);
    if (parsed.error) return parsed.error;
    const { email, otp } = parsed.data;

    const user = await db.user.findUnique({
      where: { email },
      select: { id: true, emailVerified: true },
    });

    // Unknown email: same shape as a wrong code — no account enumeration.
    if (!user) return invalidCode();

    if (user.emailVerified) {
      // Idempotent success: the goal state is already reached.
      return ok({ verified: true, message: "Email already verified. You can log in." });
    }

    const result = await verifyAndConsumeOtp(user.id, otp);

    if (!result.ok) {
      switch (result.reason) {
        case "wrong_code":
          return invalidCode(result.attemptsRemaining);
        case "too_many_attempts":
          return fail(
            400,
            "OTP_LOCKED",
            "Too many wrong attempts — that code has been invalidated. Request a new one."
          );
        case "expired":
        case "no_active_code":
        default:
          return codeExpired();
      }
    }

    // Check if this email matches the user's campus domain — if so,
    // auto-mark as campus-verified (they proved they own a college email).
    // Personal emails (Gmail etc.) only get emailVerified, not campusVerified.
    const fullUser = await db.user.findUnique({
      where: { id: user.id },
      select: { campusId: true },
    });
    let campusVerifiedData: { campusVerified?: boolean; campusEmail?: string } = {};
    if (fullUser?.campusId) {
      const { validateEmailForCampus } = await import("@/lib/campus");
      const check = await validateEmailForCampus(fullUser.campusId, email);
      if (check.ok) {
        campusVerifiedData = { campusVerified: true, campusEmail: email };
      }
    }

    await db.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        ...campusVerifiedData,
      },
    });

    return ok({ verified: true, message: "Email verified! You can log in now." });
  } catch (err) {
    return handleRouteError(err);
  }
}
