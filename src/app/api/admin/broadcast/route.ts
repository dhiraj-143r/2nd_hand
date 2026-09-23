/**
 * Admin broadcast API.
 *
 *   GET  /api/admin/broadcast?campusId=…&categories=BOOKS,ELECTRONICS
 *          — recipient-count preview for the given targeting.
 *   POST /api/admin/broadcast
 *          — send the broadcast; returns per-channel delivery counts.
 *
 * Admin-only (re-checked against the DB). POST is rate-limited to 5/min per
 * admin so a fat-finger can't spam every student's inbox.
 */
import { z } from "zod";
import { Category } from "@prisma/client";

import { requireAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  badRequest,
  handleRouteError,
  ok,
  parseBody,
  tooManyRequests,
} from "@/lib/api";
import { sharedRateLimiter } from "@/lib/rate-limit";
import { countRecipients, sendBroadcast } from "@/lib/broadcast";

const broadcastLimiter = sharedRateLimiter("admin-broadcast", 5, 60_000);

const CATEGORY_VALUES = Object.values(Category) as [Category, ...Category[]];

const campusTarget = z
  .string()
  .trim()
  .min(1)
  .refine((v) => v === "ALL" || v.length > 0, "Invalid campus");

const sendSchema = z.object({
  campusId: campusTarget,
  categories: z.array(z.enum(CATEGORY_VALUES)).max(CATEGORY_VALUES.length).default([]),
  channels: z
    .array(z.enum(["INAPP", "WHATSAPP", "EMAIL", "PUSH"]))
    .min(1, "Pick at least one channel"),
  title: z.string().trim().min(2, "Title is too short").max(120),
  body: z.string().trim().min(2, "Message is too short").max(2000),
});

/** Validate a "ALL" or real campus id; returns false if the id is bogus. */
async function campusTargetExists(campusId: string): Promise<boolean> {
  if (campusId === "ALL") return true;
  const c = await db.campus.findUnique({
    where: { id: campusId },
    select: { id: true },
  });
  return Boolean(c);
}

export async function GET(req: Request) {
  try {
    await requireAdminOrMarketing();

    const url = new URL(req.url);
    const campusId = url.searchParams.get("campusId")?.trim() || "ALL";
    const rawCats = url.searchParams.get("categories")?.trim() ?? "";
    const categories = rawCats
      .split(",")
      .map((s) => s.trim())
      .filter((s): s is Category => (CATEGORY_VALUES as string[]).includes(s));

    if (!(await campusTargetExists(campusId))) {
      return badRequest("Unknown campus");
    }

    const recipients = await countRecipients(campusId, categories);
    return ok({ recipients });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actorId = (await requireAdminOrMarketing()).id;

    const { success, retryAfterSeconds } = await broadcastLimiter.limit(
      `admin-broadcast:${actorId}`
    );
    if (!success) return tooManyRequests(retryAfterSeconds);

    const parsed = await parseBody(req, sendSchema);
    if (parsed.error) return parsed.error;

    if (!(await campusTargetExists(parsed.data.campusId))) {
      return badRequest("Unknown campus", { campusId: "This campus does not exist" });
    }

    const result = await sendBroadcast({
      campusId: parsed.data.campusId,
      categories: parsed.data.categories,
      channels: parsed.data.channels,
      title: parsed.data.title,
      body: parsed.data.body,
      actorId,
    });

    return ok(result);
  } catch (err) {
    return handleRouteError(err);
  }
}
