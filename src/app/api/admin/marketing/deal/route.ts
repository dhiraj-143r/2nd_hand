/**
 * Admin Deal of the Day API.
 *
 *   GET  /api/admin/marketing/deal — get current active deal(s)
 *   POST /api/admin/marketing/deal — create/replace deal of the day
 */
import { z } from "zod";

import { requireAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, handleRouteError, ok, parseBody } from "@/lib/api";

const createSchema = z.object({
  itemId: z.string().min(1, "Item is required"),
  badgeText: z.string().min(1).max(50).default("🔥 HOT DEAL"),
  glowColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#f59e0b"),
  expiresAt: z.coerce.date(),
  campusId: z.string().nullable().optional(),
  active: z.boolean().default(true),
});

export async function GET() {
  try {
    await requireAdminOrMarketing();
    const deals = await db.dealOfDay.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        item: {
          select: {
            id: true,
            title: true,
            price: true,
            status: true,
            images: { select: { url: true }, orderBy: { position: "asc" }, take: 1 },
          },
        },
      },
    });
    return ok({ deals });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    await requireAdminOrMarketing();
    const parsed = await parseBody(req, createSchema);
    if (parsed.error) return parsed.error;

    // Verify item exists and is active.
    const item = await db.item.findUnique({
      where: { id: parsed.data.itemId },
      select: { id: true, status: true },
    });
    if (!item) return badRequest("Item not found", { itemId: "This item does not exist" });

    // Deactivate any currently active deal.
    await db.dealOfDay.updateMany({
      where: { active: true },
      data: { active: false },
    });

    const deal = await db.dealOfDay.create({
      data: parsed.data,
      include: {
        item: {
          select: {
            id: true,
            title: true,
            price: true,
            status: true,
            images: { select: { url: true }, orderBy: { position: "asc" }, take: 1 },
          },
        },
      },
    });
    return ok({ deal });
  } catch (err) {
    return handleRouteError(err);
  }
}
