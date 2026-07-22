/**
 * New-item alerts: when a listing goes live, ping every opted-in user whose
 * alert categories match (empty selection = all categories). Two channels:
 *   - in-app Notification rows (NEW_ITEM_ALERT), batched with createMany
 *   - WhatsApp via the provider abstraction, capped per item so one posting
 *     can't fan out into thousands of external sends
 *
 * Entirely best-effort and fire-and-forget from the item-creation path:
 * a failure here must never fail (or slow) the seller's publish.
 */
import type { Category, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { sendWhatsApp } from "@/lib/whatsapp";

/** Safety cap on external sends per new item (in-app alerts are uncapped). */
const WHATSAPP_FANOUT_CAP = 200;

export async function alertUsersOfNewItem(item: {
  id: string;
  title: string;
  price: number;
  category: Category;
  sellerId: string;
  campusId: string | null;
}): Promise<void> {
  // Only alert users who could actually browse to this item, i.e. those whose
  // visible campus set includes the item's campus: their own campus, or a
  // campus their admin linked via visibleCampusIds. Legacy users with no
  // campus (and items with no campus) fall back to the pre-campus behaviour of
  // matching everyone.
  const campusVisibility: Prisma.UserWhereInput[] | undefined = item.campusId
    ? [
        { campusId: item.campusId }, // same campus
        { campus: { visibleCampusIds: { has: item.campusId } } }, // admin-linked
        { campusId: null }, // legacy user — sees the whole catalog
      ]
    : undefined;

  const subscribers = await db.user.findMany({
    where: {
      whatsappOptIn: true,
      id: { not: item.sellerId }, // never alert the seller about their own item
      phone: { not: null },
      AND: [
        {
          OR: [
            { alertCategories: { isEmpty: true } }, // opted in to everything
            { alertCategories: { has: item.category } },
          ],
        },
        ...(campusVisibility ? [{ OR: campusVisibility }] : []),
      ],
    },
    select: { id: true, phone: true, name: true },
  });
  if (subscribers.length === 0) return;

  // In-app notifications for everyone matched.
  await db.notification.createMany({
    data: subscribers.map((u) => ({
      userId: u.id,
      type: "NEW_ITEM_ALERT" as const,
      payload: {
        itemId: item.id,
        itemTitle: item.title,
        price: item.price,
        category: item.category,
      },
    })),
  });

  // WhatsApp pings, capped. Sequential is fine at campus scale for the console
  // provider; a real provider swap should batch/queue here.
  let shouldSendWhatsApp = true;
  if (item.campusId) {
    const campus = await db.campus.findUnique({
      where: { id: item.campusId },
      select: { whatsappNewItemAlerts: true },
    });
    if (campus && !campus.whatsappNewItemAlerts) {
      shouldSendWhatsApp = false;
    }
  }

  if (shouldSendWhatsApp) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const body = [
      `🛍️ New item added on FARZii for your campus: ${item.title} at ${formatPrice(item.price)}!`,
      `${appUrl}/items/${item.id}`,
    ].join("\n");

    for (const u of subscribers.slice(0, WHATSAPP_FANOUT_CAP)) {
      if (!u.phone) continue;
      await sendWhatsApp({
        to: u.phone,
        body,
        templateName: "new_item_alert",
        templateParams: [item.title, formatPrice(item.price).replace("₹", "")],
        templateButtonUrlParam: item.id,
      }).catch((err) =>
        console.error(`[alerts] whatsapp send failed for ${u.id}:`, err)
      );
    }
  }
}
