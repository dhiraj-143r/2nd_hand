/**
 * Notification creation helpers — the single place that knows each
 * NotificationType's payload shape. Creation is best-effort: a failed
 * notification must never fail the action that triggered it, so callers
 * that treat it as fire-and-forget should wrap in try/catch (the helpers
 * themselves throw so transactional callers can opt in).
 *
 * Payload contracts (consumed by /notifications and the navbar badge):
 *   NEW_MESSAGE     { conversationId, itemId, itemTitle, fromName }
 *   ITEM_FAVORITED  { itemId, itemTitle, byName }
 *   ITEM_SOLD       { itemId, itemTitle }
 *
 * Note: the REVIEW_RECEIVED notification type still exists in the schema for
 * back-compat, but reviews have been removed so it is no longer created.
 */
import { db } from "@/lib/db";
import { sendPushToUser } from "@/lib/push";
import { sendWhatsApp } from "@/lib/whatsapp";

/** Seller gets notified when someone saves their listing (never on unsave). */
export async function notifyItemFavorited(
  sellerId: string,
  payload: { itemId: string; itemTitle: string; byName: string }
): Promise<void> {
  await db.notification.create({
    data: { userId: sellerId, type: "ITEM_FAVORITED", payload },
  });

  // Push notification — best effort
  sendPushToUser(sellerId, {
    title: `❤️ ${payload.byName} saved your listing`,
    body: payload.itemTitle,
    data: { type: "ITEM_FAVORITED", itemId: payload.itemId },
  }).catch((err) =>
    console.error(`[notifications] push failed for ITEM_FAVORITED:`, err)
  );
}

/**
 * Recipient gets a NEW_MESSAGE notification — but only if they don't already
 * have an *unread* one for this conversation. One unread "you have messages
 * from X" per thread; opening the thread clears it, the next message re-arms it.
 */
export async function notifyNewMessage(
  recipientId: string,
  payload: {
    conversationId: string;
    itemId: string;
    itemTitle: string;
    fromName: string;
  }
): Promise<void> {
  const existing = await db.notification.findFirst({
    where: {
      userId: recipientId,
      type: "NEW_MESSAGE",
      readAt: null,
      payload: { path: ["conversationId"], equals: payload.conversationId },
    },
    select: { id: true },
  });
  if (existing) return;

  await db.notification.create({
    data: { userId: recipientId, type: "NEW_MESSAGE", payload },
  });

  // Push notification — always fire for new messages
  sendPushToUser(recipientId, {
    title: `💬 ${payload.fromName}`,
    body: `New message about "${payload.itemTitle}"`,
    data: {
      type: "NEW_MESSAGE",
      conversationId: payload.conversationId,
      itemId: payload.itemId,
    },
  }).catch((err) =>
    console.error(`[notifications] push failed for NEW_MESSAGE:`, err)
  );

  const recipient = await db.user.findUnique({
    where: { id: recipientId },
    select: { phone: true, whatsappOptIn: true, campus: { select: { whatsappMessageAlerts: true } } },
  });

  if (
    recipient?.phone &&
    recipient.whatsappOptIn &&
    (recipient.campus === null || recipient.campus.whatsappMessageAlerts)
  ) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    await sendWhatsApp({
      to: recipient.phone,
      body: `💬 You have a new message on FARZii from ${payload.fromName} regarding ${payload.itemTitle}!\n${appUrl}/chats`,
      templateName: "new_message_alert",
      templateParams: [payload.fromName, payload.itemTitle],
    }).catch((err) =>
      console.error(`[notifications] whatsapp send failed for ${recipientId}:`, err)
    );
  }
}

/**
 * When a listing is marked SOLD, tell everyone who favorited it (the seller
 * cannot favorite their own item, so no self-notification is possible).
 */
export async function notifyFavoritersItemSold(itemId: string): Promise<void> {
  const item = await db.item.findUnique({
    where: { id: itemId },
    select: {
      title: true,
      favorites: { select: { userId: true } },
    },
  });
  if (!item || item.favorites.length === 0) return;

  await db.notification.createMany({
    data: item.favorites.map(({ userId }) => ({
      userId,
      type: "ITEM_SOLD" as const,
      payload: { itemId, itemTitle: item.title },
    })),
  });
}
