/**
 * Admin announcements API.
 *
 *   GET  /api/admin/marketing/announcements — list all
 *   POST /api/admin/marketing/announcements — create one
 */
import { z } from "zod";

import { requireAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok, parseBody } from "@/lib/api";

const createSchema = z.object({
  text: z.string().min(1, "Text is required").max(300),
  emoji: z.string().max(10).nullable().optional(),
  linkUrl: z.string().url().nullable().optional(),
  linkLabel: z.string().max(50).nullable().optional(),
  bgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#16a34a"),
  textColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#ffffff"),
  campusId: z.string().nullable().optional(),
  priority: z.number().int().min(0).max(100).default(0),
  active: z.boolean().default(true),
  startsAt: z.coerce.date().optional(),
  expiresAt: z.coerce.date().nullable().optional(),
});

export async function GET() {
  try {
    await requireAdminOrMarketing();
    const announcements = await db.announcement.findMany({
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    });
    return ok({ announcements });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    await requireAdminOrMarketing();
    const parsed = await parseBody(req, createSchema);
    if (parsed.error) return parsed.error;

    const announcement = await db.announcement.create({
      data: parsed.data,
    });
    return ok({ announcement });
  } catch (err) {
    return handleRouteError(err);
  }
}
