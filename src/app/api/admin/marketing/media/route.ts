/**
 * Admin CRUD for marketing media carousel entries.
 * GET  — list all (including inactive) for admin table
 * POST — create a new media entry
 * PUT  — update an existing entry
 */
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok, parseBody, badRequest } from "@/lib/api";

const createSchema = z.object({
  title: z.string().min(1).max(120),
  mediaUrl: z.string().url(),
  mediaType: z.enum(["image", "video"]).default("image"),
  linkUrl: z.string().url().nullable().optional(),
  linkLabel: z.string().max(60).nullable().optional(),
  campusId: z.string().nullable().optional(),
  active: z.boolean().default(true),
});

const updateSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(120).optional(),
  mediaUrl: z.string().url().optional(),
  mediaType: z.enum(["image", "video"]).optional(),
  linkUrl: z.string().url().nullable().optional(),
  linkLabel: z.string().max(60).nullable().optional(),
  position: z.number().int().min(0).optional(),
  campusId: z.string().nullable().optional(),
  active: z.boolean().optional(),
});

export async function GET() {
  try {
    await requireAdmin();
    const media = await db.marketingMedia.findMany({
      orderBy: { position: "asc" },
    });
    return ok({ media });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const parsed = await parseBody(req, createSchema);
    if (parsed.error) return parsed.error;

    // Set position to end of list
    const maxPos = await db.marketingMedia.aggregate({ _max: { position: true } });
    const nextPos = (maxPos._max.position ?? -1) + 1;

    const entry = await db.marketingMedia.create({
      data: {
        ...parsed.data,
        position: nextPos,
      },
    });
    return ok({ media: entry });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(req: Request) {
  try {
    await requireAdmin();
    const parsed = await parseBody(req, updateSchema);
    if (parsed.error) return parsed.error;

    const { id, ...data } = parsed.data;
    const existing = await db.marketingMedia.findUnique({ where: { id } });
    if (!existing) return badRequest("Media entry not found");

    const updated = await db.marketingMedia.update({
      where: { id },
      data,
    });
    return ok({ media: updated });
  } catch (err) {
    return handleRouteError(err);
  }
}
