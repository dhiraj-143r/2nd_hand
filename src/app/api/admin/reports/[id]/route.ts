/**
 * PATCH /api/admin/reports/:id — moderation actions.
 * Body: { action: "HIDE_ITEM" | "DISMISS" }.
 *
 * HIDE_ITEM: item → HIDDEN and every OPEN report on it → RESOLVED.
 * DISMISS: this report → DISMISSED, item untouched.
 *
 * Role is re-checked against the DB — the JWT role in middleware is only a
 * stale hint, per the middleware's own contract.
 */
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, notFound, ok, parseBody } from "@/lib/api";

const actionSchema = z.object({
  action: z.enum(["HIDE_ITEM", "DISMISS"]),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: RouteContext) {
  try {
    await requireAdmin();

    const { id } = await params;
    const parsed = await parseBody(req, actionSchema);
    if (parsed.error) return parsed.error;

    const report = await db.report.findUnique({
      where: { id },
      select: { id: true, itemId: true, status: true },
    });
    if (!report) return notFound("Report not found");

    if (parsed.data.action === "HIDE_ITEM") {
      await db.$transaction([
        db.item.update({
          where: { id: report.itemId },
          data: { status: "HIDDEN" },
        }),
        db.report.updateMany({
          where: { itemId: report.itemId, status: "OPEN" },
          data: { status: "RESOLVED" },
        }),
      ]);
      return ok({ resolved: true, itemHidden: true });
    }

    await db.report.update({
      where: { id },
      data: { status: "DISMISSED" },
    });
    return ok({ resolved: true, itemHidden: false });
  } catch (err) {
    return handleRouteError(err);
  }
}
