/**
 * PATCH /api/admin/campuses/:id — update a campus.
 *
 * Editable: name, emailDomains, active, and visibleCampusIds (the other
 * campuses whose items this campus's students may browse). Every field is
 * optional; only the provided ones change.
 *
 * visibleCampusIds are validated to be real, existing campus ids; the campus's
 * own id is stripped out (resolveVisibleCampusIds always re-adds self, so
 * storing it would be redundant).
 *
 * Admin-only, re-checked against the DB (middleware role is only a hint).
 */
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, handleRouteError, notFound, ok, parseBody } from "@/lib/api";

const DOMAIN_RE = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

const patchSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    emailDomains: z
      .array(
        z
          .string()
          .trim()
          .toLowerCase()
          .transform((d) => d.replace(/^@+/, ""))
          .refine((d) => DOMAIN_RE.test(d), "Not a valid domain")
      )
      .min(1, "At least one email domain is required")
      .max(5, "At most 5 email domains")
      .optional(),
    active: z.boolean().optional(),
    visibleCampusIds: z.array(z.string().min(1)).max(50).optional(),
    requireVerificationToSell: z.boolean().optional(),
    requireApprovalToList: z.boolean().optional(),
    whatsappNewItemAlerts: z.boolean().optional(),
    whatsappMessageAlerts: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Provide at least one field to update",
  });

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: RouteContext) {
  try {
    await requireAdmin();

    const { id } = await params;
    const parsed = await parseBody(req, patchSchema);
    if (parsed.error) return parsed.error;

    const campus = await db.campus.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!campus) return notFound("Campus not found");

    const data: {
      name?: string;
      emailDomains?: string[];
      active?: boolean;
      visibleCampusIds?: string[];
      requireVerificationToSell?: boolean;
      requireApprovalToList?: boolean;
      whatsappNewItemAlerts?: boolean;
      whatsappMessageAlerts?: boolean;
    } = {};

    if (parsed.data.name !== undefined) data.name = parsed.data.name;
    if (parsed.data.active !== undefined) data.active = parsed.data.active;
    if (parsed.data.requireVerificationToSell !== undefined) {
      data.requireVerificationToSell = parsed.data.requireVerificationToSell;
    }
    if (parsed.data.requireApprovalToList !== undefined) {
      data.requireApprovalToList = parsed.data.requireApprovalToList;
    }
    if (parsed.data.whatsappNewItemAlerts !== undefined) {
      data.whatsappNewItemAlerts = parsed.data.whatsappNewItemAlerts;
    }
    if (parsed.data.whatsappMessageAlerts !== undefined) {
      data.whatsappMessageAlerts = parsed.data.whatsappMessageAlerts;
    }
    if (parsed.data.emailDomains !== undefined) {
      data.emailDomains = Array.from(new Set(parsed.data.emailDomains));
    }

    if (parsed.data.visibleCampusIds !== undefined) {
      // Strip self + dupes, then verify every referenced campus exists.
      const requested = Array.from(
        new Set(parsed.data.visibleCampusIds.filter((cid) => cid !== id))
      );
      if (requested.length > 0) {
        const found = await db.campus.findMany({
          where: { id: { in: requested } },
          select: { id: true },
        });
        if (found.length !== requested.length) {
          const foundIds = new Set(found.map((c) => c.id));
          const missing = requested.filter((cid) => !foundIds.has(cid));
          return badRequest("Some linked campuses do not exist", {
            visibleCampusIds: `Unknown campus id(s): ${missing.join(", ")}`,
          });
        }
      }
      data.visibleCampusIds = requested;
    }

    const updated = await db.campus.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        slug: true,
        emailDomains: true,
        active: true,
        visibleCampusIds: true,
        requireVerificationToSell: true,
        requireApprovalToList: true,
        whatsappNewItemAlerts: true,
        whatsappMessageAlerts: true,
      },
    });

    return ok({ campus: updated });
  } catch (err) {
    return handleRouteError(err);
  }
}

/**
 * DELETE /api/admin/campuses/:id — remove a campus.
 *
 * Refuses if the campus still has students or items (deleting would orphan
 * their accounts/listings). The admin should deactivate such a campus instead.
 * Also cleans the id out of any other campus's visibleCampusIds.
 */
export async function DELETE(_req: Request, { params }: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await params;

    const campus = await db.campus.findUnique({
      where: { id },
      select: {
        id: true,
        _count: { select: { users: true, items: true } },
      },
    });
    if (!campus) return notFound("Campus not found");

    if (campus._count.users > 0 || campus._count.items > 0) {
      return badRequest(
        `Can't delete: this campus has ${campus._count.users} student(s) and ${campus._count.items} item(s). Deactivate it instead.`
      );
    }

    // Remove this id from any other campus's cross-visibility lists.
    const linked = await db.campus.findMany({
      where: { visibleCampusIds: { has: id } },
      select: { id: true, visibleCampusIds: true },
    });
    await db.$transaction([
      ...linked.map((c) =>
        db.campus.update({
          where: { id: c.id },
          data: { visibleCampusIds: c.visibleCampusIds.filter((v) => v !== id) },
        })
      ),
      db.campus.delete({ where: { id } }),
    ]);

    return ok({ deleted: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
