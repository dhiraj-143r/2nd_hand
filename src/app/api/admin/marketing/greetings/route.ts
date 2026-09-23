/**
 * Admin greeting templates API.
 *
 *   GET  /api/admin/marketing/greetings — list all templates
 *   POST /api/admin/marketing/greetings — create template
 */
import { z } from "zod";

import { requireAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok, parseBody } from "@/lib/api";

const TIME_SLOTS = ["morning", "afternoon", "evening", "night", "return", "post_purchase"] as const;

const createSchema = z.object({
  timeSlot: z.enum(TIME_SLOTS),
  text: z.string().min(1, "Text is required").max(200),
  subtext: z.string().max(200).nullable().optional(),
  emoji: z.string().max(10).nullable().optional(),
  active: z.boolean().default(true),
  priority: z.number().int().min(0).max(100).default(0),
});

export async function GET() {
  try {
    await requireAdminOrMarketing();
    const greetings = await db.greetingTemplate.findMany({
      orderBy: [{ timeSlot: "asc" }, { priority: "desc" }],
    });
    return ok({ greetings });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    await requireAdminOrMarketing();
    const parsed = await parseBody(req, createSchema);
    if (parsed.error) return parsed.error;

    const greeting = await db.greetingTemplate.create({
      data: parsed.data,
    });
    return ok({ greeting });
  } catch (err) {
    return handleRouteError(err);
  }
}
