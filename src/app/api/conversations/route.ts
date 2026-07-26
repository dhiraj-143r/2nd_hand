/**
 * /api/conversations
 *
 * GET  — the viewer's threads (buyer or seller), latest activity first, each
 *        with item summary, other party, last message, and unread count.
 * POST — { itemId, firstMessage? } get-or-create (unique on itemId+buyerId).
 *        buyer≠seller (400); missing/HIDDEN item → 404. Returns
 *        { conversationId, created } (201 when created).
 */
import { requireUser } from "@/lib/auth/session";
import {
  badRequest,
  handleRouteError,
  notFound,
  ok,
  parseBody,
} from "@/lib/api";
import {
  getOrCreateConversation,
  listConversationsForUser,
} from "@/lib/conversations";
import { createConversationSchema } from "@/lib/validators/chat";

export async function GET() {
  try {
    const user = await requireUser();
    const conversations = await listConversationsForUser(user.id);
    return ok({ conversations });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();

    const parsed = await parseBody(req, createConversationSchema);
    if (parsed.error) return parsed.error;
    const { itemId, firstMessage } = parsed.data;

    const result = await getOrCreateConversation(user.id, itemId, firstMessage);
    if (!result.ok) {
      return result.error === "OWN_ITEM"
        ? badRequest("You can't start a chat about your own listing")
        : notFound("Item not found");
    }

    return ok(
      { conversationId: result.conversationId, created: result.created },
      { status: result.created ? 201 : 200 }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

// this code is about to have the file ehich cannot be changes 