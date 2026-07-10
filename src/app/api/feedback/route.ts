/**
 * POST /api/feedback — any logged-in user sends feedback (suggestions/bugs),
 * with up to 3 optional screenshot URLs from our upload endpoint. Visible only
 * to admins (see /admin/feedback). Rate-limited to curb spam.
 */
import { z } from "zod";

import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { fail, handleRouteError, ok, parseBody } from "@/lib/api";
import { sharedRateLimiter } from "@/lib/rate-limit";
import { uploadedImageUrlSchema } from "@/lib/validators/item";

const feedbackSchema = z.object({
  message: z
    .string()
    .trim()
    .min(5, "Please write at least a few words")
    .max(2000, "Keep it under 2000 characters"),
  images: z.array(uploadedImageUrlSchema).max(3, "At most 3 images").optional(),
});

/** 5 feedback submissions / 10 min / user. */
const feedbackLimiter = sharedRateLimiter("feedback", 5, 10 * 60_000);

export async function POST(req: Request) {
  try {
    const user = await requireUser();

    const rl = await feedbackLimiter.limit(`feedback:${user.id}`);
    if (!rl.success) {
      return fail(429, "RATE_LIMITED", "Thanks! You've sent a lot just now — try again shortly.");
    }

    const parsed = await parseBody(req, feedbackSchema);
    if (parsed.error) return parsed.error;

    await db.feedback.create({
      data: {
        userId: user.id,
        message: parsed.data.message,
        images: parsed.data.images ?? [],
      },
    });

    return ok({ sent: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
