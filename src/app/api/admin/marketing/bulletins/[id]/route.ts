/**
 * DELETE /api/admin/marketing/bulletins/:id — delete a bulletin.
 */
import { requireAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok, badRequest } from "@/lib/api";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminOrMarketing();
    const { id } = await params;

    const existing = await db.bulletin.findUnique({ where: { id } });
    if (!existing) return badRequest("Bulletin not found");

    await db.bulletin.delete({ where: { id } });
    return ok({ deleted: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
