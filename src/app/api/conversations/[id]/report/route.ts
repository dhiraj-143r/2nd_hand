/**
 * POST /api/conversations/:id/report — a participant reports a conversation.
 *
 * Privacy: only a buyer/seller of the conversation may report it. A
 * non-participant (or a stranger probing an id) gets an indistinguishable 404 —
 * we never confirm the conversation exists. One report per (reporter, convo);
 * repeat reports are absorbed silently (upsert), so the button is idempotent.
 */
import { z } from "zod";

import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { fail, handleRouteError, notFound, ok, parseBody } from "@/lib/api";
import { getConversationForUser } from "@/lib/conversations";
import { sharedRateLimiter } from "@/lib/rate-limit";

const reportSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, "Please describe the problem (at least 10 characters)")
    .max(500, "Keep it under 500 characters"),
});

/** 5 reports / hour / user. */
const chatReportLimiter = sharedRateLimiter("chat-reports", 5, 60 * 60_000);

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: RouteContext) {
  try {
    const user = await requireUser();

    const rl = await chatReportLimiter.limit(`chat-reports:${user.id}`);
    if (!rl.success) return fail(429, "RATE_LIMITED", "Too many reports. Try later.");

    const { id } = await params;
    const parsed = await parseBody(req, reportSchema);
    if (parsed.error) return parsed.error;

    // Participant gate: null for missing OR non-participant — same 404 either
    // way, so a stranger can neither report nor detect the conversation.
    const conversation = await getConversationForUser(id, user.id);
    if (!conversation) return notFound("Conversation not found");

    // Idempotent on the unique (reporterId, conversationId). Repeat reports keep
    // the existing row (and its status) rather than erroring or reopening.
    await db.conversationReport.upsert({
      where: {
        reporterId_conversationId: {
          reporterId: user.id,
          conversationId: conversation.id,
        },
      },
      create: {
        reporterId: user.id,
        conversationId: conversation.id,
        reason: parsed.data.reason,
      },
      update: {},
    });

    return ok({ reported: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
