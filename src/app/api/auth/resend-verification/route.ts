import { z } from "zod";
import { db } from "@/lib/db";
import { handleRouteError, ok, parseBody, tooManyRequests } from "@/lib/api";
import { createVerificationOtp } from "@/lib/auth/tokens";
import { sendOtpEmail } from "@/lib/email";
import { clientIp, resendVerificationLimiter } from "@/lib/rate-limit";

const resendSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
});

export async function POST(req: Request) {
  try {
    const rl = await resendVerificationLimiter.limit(`resend:${clientIp(req)}`);
    if (!rl.success) return tooManyRequests(rl.retryAfterSeconds);

    const parsed = await parseBody(req, resendSchema);
    if (parsed.error) return parsed.error;
    const { email } = parsed.data;

    const user = await db.user.findUnique({
      where: { email },
      select: { id: true, email: true, emailVerified: true },
    });

    // Only send when it makes sense; the response is identical either way so
    // this endpoint cannot be used to probe which emails have accounts.
    if (user && !user.emailVerified) {
      const code = await createVerificationOtp(user.id);
      await sendOtpEmail(user.email, code);
    }

    return ok({
      message:
        "If an unverified account exists for that email, a new code has been sent.",
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
