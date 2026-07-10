/**
 * POST /api/conversations/:id/read — mark the other party's messages in this
 * thread as read (and clear the matching unread NEW_MESSAGE notification so
 * the badge agrees). Participants only; non-participants get 404.
 * Idempotent — safe for the client to fire on open and on every incoming
 * batch while visible.
 */
import { requireUser } from "@/lib/auth/session";
import { handleRouteError, notFound, ok } from "@/lib/api";
import {
  getConversationForUser,
  markConversationRead,
} from "@/lib/conversations";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: RouteContext) {
  try {
    const user = await requireUser();
    const { id } = await params;

    const conversation = await getConversationForUser(id, user.id);
    if (!conversation) return notFound("Conversation not found");

    const updated = await markConversationRead(id, user.id);
    return ok({ updated });
  } catch (err) {
    return handleRouteError(err);
  }
}
