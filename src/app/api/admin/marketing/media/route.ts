/**
 * Admin CRUD for marketing media carousel entries.
 * GET  — list all (including inactive/expired) for admin table
 * POST — create a new media entry
 * PUT  — update an existing entry
 */
import { z } from "zod";
import { requireAdminOrMarketing } from "@/lib/auth/session";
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
  allowFullscreen: z.boolean().default(true),
  // Scheduling
  startsAt: z.string().datetime().optional(), // ISO string
  expiresAt: z.string().datetime().nullable().optional(),
  // View limits
  maxViewsPerUser: z.number().int().min(0).max(100).default(0),
  // Display timing
  displayDurationMs: z.number().int().min(1000).max(30000).default(5000),
  // Audience
  targetAudience: z.enum(["all", "logged_in", "logged_out"]).default("all"),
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
  allowFullscreen: z.boolean().optional(),
  startsAt: z.string().datetime().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  maxViewsPerUser: z.number().int().min(0).max(100).optional(),
  displayDurationMs: z.number().int().min(1000).max(30000).optional(),
  targetAudience: z.enum(["all", "logged_in", "logged_out"]).optional(),
});

export async function GET() {
  try {
    await requireAdminOrMarketing();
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
    await requireAdminOrMarketing();
    const parsed = await parseBody(req, createSchema);
    if (parsed.error) return parsed.error;

    // Set position to end of list
    const maxPos = await db.marketingMedia.aggregate({ _max: { position: true } });
    const nextPos = (maxPos._max.position ?? -1) + 1;

    const { startsAt, expiresAt, ...rest } = parsed.data;
    const entry = await db.marketingMedia.create({
      data: {
        ...rest,
        position: nextPos,
        ...(startsAt && { startsAt: new Date(startsAt) }),
        ...(expiresAt !== undefined && {
          expiresAt: expiresAt ? new Date(expiresAt) : null,
        }),
      },
    });
    return ok({ media: entry });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(req: Request) {
  try {
    await requireAdminOrMarketing();
    const parsed = await parseBody(req, updateSchema);
    if (parsed.error) return parsed.error;

    const { id, startsAt, expiresAt, ...rest } = parsed.data;
    const existing = await db.marketingMedia.findUnique({ where: { id } });
    if (!existing) return badRequest("Media entry not found");

    const updated = await db.marketingMedia.update({
      where: { id },
      data: {
        ...rest,
        ...(startsAt !== undefined && { startsAt: new Date(startsAt) }),
        ...(expiresAt !== undefined && {
          expiresAt: expiresAt ? new Date(expiresAt) : null,
        }),
      },
    });
    return ok({ media: updated });
  } catch (err) {
    return handleRouteError(err);
  }
}
