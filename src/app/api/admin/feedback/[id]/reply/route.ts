/**
 * POST /api/admin/feedback/:id/reply — admin replies to a piece of feedback.
 * Delivers the reply to the student as an in-app SYSTEM notification (shows in
 * their notifications with title + body), and marks the feedback read.
 * Admin-only (404 for everyone else).
 */
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, notFound, ok, parseBody } from "@/lib/api";

const replySchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, "Write a reply")
    .max(1000, "Keep it under 1000 characters"),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await params;

    const parsed = await parseBody(req, replySchema);
    if (parsed.error) return parsed.error;

    const feedback = await db.feedback.findUnique({
      where: { id },
      select: { userId: true },
    });
    if (!feedback) return notFound("Feedback not found");

    await db.$transaction([
      db.notification.create({
        data: {
          userId: feedback.userId,
          type: "SYSTEM",
          payload: {
            title: "CampusKart replied to your feedback",
            body: parsed.data.message,
          },
        },
      }),
      db.feedback.update({
        where: { id },
        data: { readAt: new Date() },
      }),
    ]);

    return ok({ sent: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
