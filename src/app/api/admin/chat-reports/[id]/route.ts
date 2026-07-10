/**
 * PATCH /api/admin/chat-reports/:id — resolve or dismiss a conversation report.
 * Body: { action: "RESOLVE" | "DISMISS" }. [id] is the ConversationReport id.
 *
 * Admin-only: requireAdmin() throws NotFoundError → 404 for everyone else, so
 * the surface is invisible to non-admins (never a 403).
 */
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, notFound, ok, parseBody } from "@/lib/api";

const actionSchema = z.object({
  action: z.enum(["RESOLVE", "DISMISS"]),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: RouteContext) {
  try {
    await requireAdmin();

    const { id } = await params;
    const parsed = await parseBody(req, actionSchema);
    if (parsed.error) return parsed.error;

    const report = await db.conversationReport.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!report) return notFound("Report not found");

    await db.conversationReport.update({
      where: { id },
      data: {
        status: parsed.data.action === "RESOLVE" ? "RESOLVED" : "DISMISSED",
      },
    });

    return ok({ resolved: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
