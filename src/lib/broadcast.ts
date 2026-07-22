/**
 * Admin broadcast — fan out one message to a targeted set of students across
 * one channel or several (in-app notification, WhatsApp, email).
 *
 * Targeting:
 *   - campus: a single campusId, or "ALL" for every campus.
 *   - categories: when non-empty, only reach users whose interest list
 *     (`alertCategories`) overlaps the chosen categories OR who left it empty
 *     (empty = "interested in everything", per the User schema contract).
 *     When empty, reach everyone in the campus scope.
 *
 * Delivery is BEST-EFFORT and MUST NOT throw on individual failures: a single
 * bad phone number or a WhatsApp/email provider hiccup must never abort the
 * whole broadcast or the API request. Fan-out is capped so an admin can't
 * accidentally trigger tens of thousands of external sends.
 */
import type { Category, Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { sendGenericEmail } from "@/lib/email";
import { sendPushToUsers } from "@/lib/push";
import { sendWhatsApp } from "@/lib/whatsapp";

export type BroadcastChannel = "INAPP" | "WHATSAPP" | "EMAIL" | "PUSH";

export interface SendBroadcastInput {
  /** A specific campus id, or "ALL" for every campus. */
  campusId: string | "ALL";
  /** Empty = everyone in scope. Otherwise, interest-filtered (see module doc). */
  categories: Category[];
  channels: BroadcastChannel[];
  title: string;
  body: string;
  /** The admin who initiated this (for audit logging). */
  actorId: string;
}

export interface BroadcastResult {
  /** Total distinct users matched by the targeting query. */
  recipients: number;
  /** Notification rows created. */
  inapp: number;
  /** WhatsApp messages the provider accepted (of those attempted). */
  whatsapp: number;
  /** Emails the provider accepted (of those attempted). */
  email: number;
  /** Push notifications delivered to devices. */
  push: number;
  /** Users eligible per channel before the fan-out cap. */
  eligible: { whatsapp: number; email: number; push: number };
}

/** Hard ceiling on external (WhatsApp / email) fan-out per broadcast. */
const EXTERNAL_FANOUT_CAP = 500;

/**
 * Build the Prisma `where` for the targeted audience. Kept separate so the
 * recipient-preview count and the actual send use identical logic.
 */
export function buildRecipientWhere(
  campusId: string | "ALL",
  categories: Category[]
): Prisma.UserWhereInput {
  const where: Prisma.UserWhereInput = {};

  if (campusId !== "ALL") where.campusId = campusId;

  if (categories.length > 0) {
    where.OR = [
      { alertCategories: { hasSome: categories } },
      { alertCategories: { isEmpty: true } },
    ];
  }

  return where;
}

/** How many students the given targeting would reach (for the UI preview). */
export async function countRecipients(
  campusId: string | "ALL",
  categories: Category[]
): Promise<number> {
  return db.user.count({ where: buildRecipientWhere(campusId, categories) });
}

/** Settle every promise, counting how many fulfilled (rejections swallowed). */
async function countFulfilled(tasks: Promise<unknown>[]): Promise<number> {
  const results = await Promise.allSettled(tasks);
  return results.filter((r) => r.status === "fulfilled").length;
}

export async function sendBroadcast(
  input: SendBroadcastInput
): Promise<BroadcastResult> {
  const { campusId, categories, channels, title, body, actorId } = input;

  const where = buildRecipientWhere(campusId, categories);
  const recipients = await db.user.findMany({
    where,
    select: { id: true, email: true, phone: true },
  });

  const result: BroadcastResult = {
    recipients: recipients.length,
    inapp: 0,
    whatsapp: 0,
    email: 0,
    push: 0,
    eligible: { whatsapp: 0, email: 0, push: 0 },
  };

  const wantInapp = channels.includes("INAPP");
  const wantWhatsapp = channels.includes("WHATSAPP");
  const wantEmail = channels.includes("EMAIL");
  const wantPush = channels.includes("PUSH");

  // --- In-app: a single bulk insert, transactional but non-fatal. ---
  if (wantInapp && recipients.length > 0) {
    try {
      const created = await db.notification.createMany({
        data: recipients.map((u) => ({
          userId: u.id,
          type: "SYSTEM" as const,
          payload: { title, body },
        })),
      });
      result.inapp = created.count;
    } catch (err) {
      console.error("[broadcast] in-app createMany failed:", err);
    }
  }

  // --- WhatsApp: only users with a phone, capped, best-effort per send. ---
  if (wantWhatsapp) {
    const withPhone = recipients.filter(
      (u): u is typeof u & { phone: string } =>
        typeof u.phone === "string" && u.phone.trim().length > 0
    );
    result.eligible.whatsapp = withPhone.length;
    const targets = withPhone.slice(0, EXTERNAL_FANOUT_CAP);
    const text = `${title}\n\n${body}`;
    result.whatsapp = await countFulfilled(
      targets.map((u) => sendWhatsApp({ to: u.phone, body: text }))
    );
  }

  // --- Email: capped, best-effort per send. ---
  if (wantEmail) {
    result.eligible.email = recipients.length;
    const targets = recipients.slice(0, EXTERNAL_FANOUT_CAP);
    result.email = await countFulfilled(
      targets.map((u) => sendGenericEmail(u.email, title, body))
    );
  }

  // --- Push: send FCM to all users with registered devices, best-effort. ---
  if (wantPush && recipients.length > 0) {
    const userIds = recipients.map((u) => u.id);
    // Count how many users actually have push tokens
    const tokenCount = await db.pushToken.count({
      where: { userId: { in: userIds } },
    });
    result.eligible.push = tokenCount;
    try {
      result.push = await sendPushToUsers(userIds, {
        title,
        body,
        data: { type: "BROADCAST", url: "/notifications" },
      });
    } catch (err) {
      console.error("[broadcast] push send failed:", err);
    }
  }

  console.info(
    `[broadcast] actor=${actorId} campus=${campusId} cats=${
      categories.join(",") || "*"
    } channels=${channels.join(",")} recipients=${result.recipients} ` +
      `inapp=${result.inapp} whatsapp=${result.whatsapp} email=${result.email} push=${result.push}`
  );

  // --- Audit log: record this broadcast for the admin history page. ---
  try {
    await db.notificationLog.create({
      data: {
        sentById: actorId,
        title,
        body,
        targetCampusId: campusId,
        targetCategories: categories,
        channels,
        recipientCount: result.recipients,
        deliveredInapp: result.inapp,
        deliveredPush: result.push,
        deliveredWhatsapp: result.whatsapp,
        deliveredEmail: result.email,
        status: "SENT",
      },
    });
  } catch (err) {
    console.error("[broadcast] failed to create audit log:", err);
  }

  return result;
}
