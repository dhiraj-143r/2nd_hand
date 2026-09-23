/**
 * DELETE /api/admin/marketing/media/[id] — remove a marketing media entry.
 * PATCH  — batch reorder all entries.
 */
import { z } from "zod";
import { requireAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok, badRequest, parseBody } from "@/lib/api";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminOrMarketing();
    const { id } = await params;

    const existing = await db.marketingMedia.findUnique({ where: { id } });
    if (!existing) return badRequest("Media entry not found");

    await db.marketingMedia.delete({ where: { id } });
    return ok({ deleted: true });
  } catch (err) {
    return handleRouteError(err);
  }
}

const reorderSchema = z.object({
  orderedIds: z.array(z.string()),
});

export async function PATCH(req: Request) {
  try {
    await requireAdminOrMarketing();
    const parsed = await parseBody(req, reorderSchema);
    if (parsed.error) return parsed.error;

    // Update positions based on array order
    await db.$transaction(
      parsed.data.orderedIds.map((id, i) =>
        db.marketingMedia.update({ where: { id }, data: { position: i } })
      )
    );

    return ok({ reordered: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
