/**
 * Admin single greeting template API.
 *
 *   PUT    /api/admin/marketing/greetings/:id — update
 *   DELETE /api/admin/marketing/greetings/:id — delete
 */
import { z } from "zod";

import { requireAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, handleRouteError, notFound, ok, parseBody } from "@/lib/api";

const TIME_SLOTS = ["morning", "afternoon", "evening", "night", "return", "post_purchase"] as const;

const updateSchema = z.object({
  timeSlot: z.enum(TIME_SLOTS).optional(),
  text: z.string().min(1).max(200).optional(),
  subtext: z.string().max(200).nullable().optional(),
  emoji: z.string().max(10).nullable().optional(),
  active: z.boolean().optional(),
  priority: z.number().int().min(0).max(100).optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(req: Request, ctx: RouteContext) {
  try {
    await requireAdminOrMarketing();
    const { id } = await ctx.params;
    if (!id) return badRequest("Missing greeting id");

    const parsed = await parseBody(req, updateSchema);
    if (parsed.error) return parsed.error;

    const existing = await db.greetingTemplate.findUnique({ where: { id } });
    if (!existing) return notFound("Greeting template not found");

    const updated = await db.greetingTemplate.update({
      where: { id },
      data: parsed.data,
    });
    return ok({ greeting: updated });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(_req: Request, ctx: RouteContext) {
  try {
    await requireAdminOrMarketing();
    const { id } = await ctx.params;
    if (!id) return badRequest("Missing greeting id");

    const existing = await db.greetingTemplate.findUnique({ where: { id } });
    if (!existing) return notFound("Greeting template not found");

    await db.greetingTemplate.delete({ where: { id } });
    return ok({ deleted: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
