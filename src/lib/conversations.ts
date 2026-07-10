/**
 * Conversation query layer — shared by the /chats pages (server components)
 * and the /api/conversations routes so list shapes, participant checks, and
 * get-or-create semantics live in exactly one place.
 *
 * Access rule: a conversation is only ever visible to its buyer or seller.
 * Non-participants get `null` — routes translate that to 404 (never 403,
 * which would leak that the conversation exists).
 */
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { notifyNewMessage } from "@/lib/notifications";

// ---------------------------------------------------------------------------
// Serialized shapes (safe to hand to client components / JSON responses)
// ---------------------------------------------------------------------------

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string; // ISO
  readAt: string | null;
}

export interface ConversationThread {
  id: string;
  updatedAt: string; // ISO
  role: "buyer" | "seller";
  item: {
    id: string;
    title: string;
    price: number; // paise
    status: string;
    coverUrl: string | null;
  };
  otherParty: {
    id: string;
    name: string;
    avatarUrl: string | null;
  };
  lastMessage: {
    body: string;
    createdAt: string; // ISO
    isOwn: boolean;
  } | null;
  unreadCount: number;
}

const partySelect = { id: true, name: true, avatarUrl: true } as const;

const threadInclude = {
  item: {
    select: {
      id: true,
      title: true,
      price: true,
      status: true,
      images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
    },
  },
  buyer: { select: partySelect },
  seller: { select: partySelect },
} satisfies Prisma.ConversationInclude;

type ThreadRow = Prisma.ConversationGetPayload<{ include: typeof threadInclude }> & {
  messages?: { body: string; createdAt: Date; senderId: string }[];
};

export function serializeMessage(m: {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: Date;
  readAt: Date | null;
}): ChatMessage {
  return {
    id: m.id,
    conversationId: m.conversationId,
    senderId: m.senderId,
    body: m.body,
    createdAt: m.createdAt.toISOString(),
    readAt: m.readAt ? m.readAt.toISOString() : null,
  };
}

function toThread(row: ThreadRow, userId: string, unreadCount: number): ConversationThread {
  const isBuyer = row.buyerId === userId;
  const other = isBuyer ? row.seller : row.buyer;
  const last = row.messages?.[0] ?? null;
  return {
    id: row.id,
    updatedAt: row.updatedAt.toISOString(),
    role: isBuyer ? "buyer" : "seller",
    item: {
      id: row.item.id,
      title: row.item.title,
      price: row.item.price,
      status: row.item.status,
      coverUrl: row.item.images[0]?.url ?? null,
    },
    otherParty: { id: other.id, name: other.name, avatarUrl: other.avatarUrl },
    lastMessage: last
      ? {
          body: last.body,
          createdAt: last.createdAt.toISOString(),
          isOwn: last.senderId === userId,
        }
      : null,
    unreadCount,
  };
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

/** All of a user's threads (as buyer or seller), most recently active first. */
export async function listConversationsForUser(
  userId: string
): Promise<ConversationThread[]> {
  const rows = await db.conversation.findMany({
    where: { OR: [{ buyerId: userId }, { sellerId: userId }] },
    orderBy: { updatedAt: "desc" },
    include: {
      ...threadInclude,
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { body: true, createdAt: true, senderId: true },
      },
    },
  });
  if (rows.length === 0) return [];

  const unread = await db.message.groupBy({
    by: ["conversationId"],
    where: {
      conversationId: { in: rows.map((r) => r.id) },
      senderId: { not: userId },
      readAt: null,
    },
    _count: { _all: true },
  });
  const unreadByConversation = new Map(
    unread.map((u) => [u.conversationId, u._count._all])
  );

  return rows.map((row) =>
    toThread(row, userId, unreadByConversation.get(row.id) ?? 0)
  );
}

export type ConversationDetail = Prisma.ConversationGetPayload<{
  include: typeof threadInclude;
}>;

/**
 * Load a conversation only if `userId` is a participant. Returns null for
 * missing OR forbidden — callers must render/return 404 for both.
 */
export async function getConversationForUser(
  id: string,
  userId: string
): Promise<ConversationDetail | null> {
  return db.conversation.findFirst({
    where: { id, OR: [{ buyerId: userId }, { sellerId: userId }] },
    include: threadInclude,
  });
}

/**
 * Load a conversation WITHOUT a participant restriction — for admin review of a
 * REPORTED conversation only.
 *
 * SECURITY: this bypasses the buyer/seller access rule, so it must NEVER be
 * called from a non-admin path, and callers MUST first confirm a
 * ConversationReport exists for `id` (the admin read page enforces this, then
 * notFound()s otherwise). It is the single, audited hole in the privacy wall.
 */
export async function getConversationForAdmin(
  id: string
): Promise<ConversationDetail | null> {
  return db.conversation.findUnique({
    where: { id },
    include: threadInclude,
  });
}

// ---------------------------------------------------------------------------
// Get-or-create
// ---------------------------------------------------------------------------

export type GetOrCreateResult =
  | { ok: true; conversationId: string; created: boolean }
  | { ok: false; error: "ITEM_NOT_FOUND" | "OWN_ITEM" };

/**
 * Idempotent thread creation, anchored on @@unique([itemId, buyerId]).
 * A concurrent duplicate create loses the race on the unique constraint and
 * falls back to reading the winner — same thread either way.
 */
export async function getOrCreateConversation(
  buyerId: string,
  itemId: string,
  firstMessage?: string
): Promise<GetOrCreateResult> {
  const item = await db.item.findUnique({
    where: { id: itemId },
    select: { id: true, title: true, status: true, sellerId: true },
  });
  // HIDDEN items behave as if they don't exist — don't leak moderation state.
  if (!item || item.status === "HIDDEN") return { ok: false, error: "ITEM_NOT_FOUND" };
  if (item.sellerId === buyerId) return { ok: false, error: "OWN_ITEM" };

  let conversationId: string;
  let created = false;

  const existing = await db.conversation.findUnique({
    where: { itemId_buyerId: { itemId, buyerId } },
    select: { id: true },
  });
  if (existing) {
    conversationId = existing.id;
  } else {
    try {
      const conversation = await db.conversation.create({
        data: { itemId, buyerId, sellerId: item.sellerId },
        select: { id: true },
      });
      conversationId = conversation.id;
      created = true;
    } catch (err) {
      // P2002: another request created it between our read and write.
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code?: string }).code === "P2002"
      ) {
        const winner = await db.conversation.findUniqueOrThrow({
          where: { itemId_buyerId: { itemId, buyerId } },
          select: { id: true },
        });
        conversationId = winner.id;
      } else {
        throw err;
      }
    }
  }

  if (firstMessage) {
    await appendMessage({
      conversationId,
      senderId: buyerId,
      recipientId: item.sellerId,
      body: firstMessage,
      item: { id: item.id, title: item.title },
      senderName: null, // resolved inside
    });
  }

  return { ok: true, conversationId, created };
}

// ---------------------------------------------------------------------------
// Append message (create + bump thread + notify recipient)
// ---------------------------------------------------------------------------

export async function appendMessage(args: {
  conversationId: string;
  senderId: string;
  recipientId: string;
  body: string;
  item: { id: string; title: string };
  /** Pass the sender's name if you already have it; null = look it up. */
  senderName: string | null;
}): Promise<ChatMessage> {
  const [message] = await db.$transaction([
    db.message.create({
      data: {
        conversationId: args.conversationId,
        senderId: args.senderId,
        body: args.body,
      },
    }),
    // Bump updatedAt so thread lists sort by latest activity.
    db.conversation.update({
      where: { id: args.conversationId },
      data: { updatedAt: new Date() },
      select: { id: true },
    }),
  ]);

  // Notification is best-effort — never fail the send over it.
  try {
    let fromName = args.senderName;
    if (!fromName) {
      const sender = await db.user.findUnique({
        where: { id: args.senderId },
        select: { name: true },
      });
      fromName = sender?.name ?? "Someone";
    }
    await notifyNewMessage(args.recipientId, {
      conversationId: args.conversationId,
      itemId: args.item.id,
      itemTitle: args.item.title,
      fromName,
    });
  } catch (err) {
    console.error("[chat] failed to create NEW_MESSAGE notification:", err);
  }

  return serializeMessage(message);
}

// ---------------------------------------------------------------------------
// Read receipts + unread badge
// ---------------------------------------------------------------------------

/**
 * Mark the *other party's* messages in a conversation as read, and clear any
 * unread NEW_MESSAGE notification for it (badge and thread agree).
 * Caller must have verified participation first.
 */
export async function markConversationRead(
  conversationId: string,
  userId: string
): Promise<number> {
  const now = new Date();
  const [messages] = await db.$transaction([
    db.message.updateMany({
      where: { conversationId, senderId: { not: userId }, readAt: null },
      data: { readAt: now },
    }),
    db.notification.updateMany({
      where: {
        userId,
        type: "NEW_MESSAGE",
        readAt: null,
        payload: { path: ["conversationId"], equals: conversationId },
      },
      data: { readAt: now },
    }),
  ]);
  return messages.count;
}

/** Total unread incoming messages across all of a user's threads. */
export async function countUnreadMessages(userId: string): Promise<number> {
  return db.message.count({
    where: {
      readAt: null,
      senderId: { not: userId },
      conversation: { OR: [{ buyerId: userId }, { sellerId: userId }] },
    },
  });
}
