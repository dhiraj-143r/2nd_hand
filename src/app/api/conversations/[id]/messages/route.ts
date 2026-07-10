/**
 * /api/conversations/:id/messages — participants only. Non-participants get
 * 404 (same as missing), never 403: existence must not leak.
 *
 * GET  ?after=<messageId> — incremental fetch for the polling transport.
 *      Anchored on the `after` message's (createdAt, id) so nothing is lost
 *      even if two messages share a millisecond; the client dedupes by id.
 *      Without `after`, returns the full history (oldest first).
 * POST { body: 1–1000 chars } — appends, bumps conversation.updatedAt, and
 *      notifies the other party (deduped per unread conversation).
 *      30 messages/min per user.
 */
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, notFound, ok, parseBody, tooManyRequests } from "@/lib/api";
import {
  appendMessage,
  getConversationForUser,
  serializeMessage,
} from "@/lib/conversations";
import { sendMessageSchema } from "@/lib/validators/chat";
import { sharedRateLimiter } from "@/lib/rate-limit";

const messageLimiter = sharedRateLimiter("send-message", 30, 60_000);

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: RouteContext) {
  try {
    const user = await requireUser();
    const { id } = await params;

    const conversation = await getConversationForUser(id, user.id);
    if (!conversation) return notFound("Conversation not found");

    const after = new URL(req.url).searchParams.get("after");

    let where;
    if (after) {
      const anchor = await db.message.findFirst({
        where: { id: after, conversationId: id },
        select: { createdAt: true },
      });
      // Unknown anchor (e.g. an optimistic client id) — full history is the
      // safe answer; the client dedupes by id.
      where = anchor
        ? {
            conversationId: id,
            OR: [
              { createdAt: { gt: anchor.createdAt } },
              { createdAt: anchor.createdAt, id: { not: after } },
            ],
          }
        : { conversationId: id };
    } else {
      where = { conversationId: id };
    }

    const messages = await db.message.findMany({
      where,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });

    return ok({ messages: messages.map(serializeMessage) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request, { params }: RouteContext) {
  try {
    const user = await requireUser();
    const { id } = await params;

    const conversation = await getConversationForUser(id, user.id);
    if (!conversation) return notFound("Conversation not found");

    const limit = await messageLimiter.limit(user.id);
    if (!limit.success) return tooManyRequests(limit.retryAfterSeconds);

    const parsed = await parseBody(req, sendMessageSchema);
    if (parsed.error) return parsed.error;

    const recipientId =
      conversation.buyerId === user.id ? conversation.sellerId : conversation.buyerId;

    const message = await appendMessage({
      conversationId: id,
      senderId: user.id,
      recipientId,
      body: parsed.data.body,
      item: { id: conversation.item.id, title: conversation.item.title },
      senderName: user.name,
    });

    return ok({ message }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
