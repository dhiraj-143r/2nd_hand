/**
 * POST /api/reports — report a listing for moderation.
 * One OPEN report per (reporter, item) — repeat reports are absorbed silently
 * so the button is idempotent from the user's point of view.
 */
import { z } from "zod";

import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { fail, handleRouteError, notFound, ok, parseBody } from "@/lib/api";
import { sharedRateLimiter } from "@/lib/rate-limit";

const reportSchema = z.object({
  itemId: z.string().min(1),
  reason: z
    .string()
    .trim()
    .min(10, "Please describe the problem (at least 10 characters)")
    .max(500, "Keep it under 500 characters"),
});

/** 5 reports / hour / user. */
const reportLimiter = sharedRateLimiter("reports", 5, 60 * 60_000);

export async function POST(req: Request) {
  try {
    const user = await requireUser();

    const rl = await reportLimiter.limit(`reports:${user.id}`);
    if (!rl.success) return fail(429, "RATE_LIMITED", "Too many reports. Try later.");

    const parsed = await parseBody(req, reportSchema);
    if (parsed.error) return parsed.error;
    const { itemId, reason } = parsed.data;

    const item = await db.item.findUnique({
      where: { id: itemId },
      select: { id: true, status: true },
    });
    if (!item || item.status === "HIDDEN") return notFound("Item not found");

    const existing = await db.report.findFirst({
      where: { reporterId: user.id, itemId, status: "OPEN" },
      select: { id: true },
    });
    if (!existing) {
      await db.report.create({
        data: { reporterId: user.id, itemId, reason },
      });
    }

    return ok({ reported: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
