/**
 * Admin single-announcement API.
 *
 *   PUT    /api/admin/marketing/announcements/:id — update
 *   DELETE /api/admin/marketing/announcements/:id — delete
 */
import { z } from "zod";

import { requireAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, handleRouteError, notFound, ok, parseBody } from "@/lib/api";

const updateSchema = z.object({
  text: z.string().min(1).max(300).optional(),
  emoji: z.string().max(10).nullable().optional(),
  linkUrl: z.string().url().nullable().optional(),
  linkLabel: z.string().max(50).nullable().optional(),
  bgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  textColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  campusId: z.string().nullable().optional(),
  priority: z.number().int().min(0).max(100).optional(),
  active: z.boolean().optional(),
  startsAt: z.coerce.date().optional(),
  expiresAt: z.coerce.date().nullable().optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(req: Request, ctx: RouteContext) {
  try {
    await requireAdminOrMarketing();
    const { id } = await ctx.params;
    if (!id) return badRequest("Missing announcement id");

    const parsed = await parseBody(req, updateSchema);
    if (parsed.error) return parsed.error;

    const existing = await db.announcement.findUnique({ where: { id } });
    if (!existing) return notFound("Announcement not found");

    const updated = await db.announcement.update({
      where: { id },
      data: parsed.data,
    });
    return ok({ announcement: updated });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(_req: Request, ctx: RouteContext) {
  try {
    await requireAdminOrMarketing();
    const { id } = await ctx.params;
    if (!id) return badRequest("Missing announcement id");

    const existing = await db.announcement.findUnique({ where: { id } });
    if (!existing) return notFound("Announcement not found");

    await db.announcement.delete({ where: { id } });
    return ok({ deleted: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
