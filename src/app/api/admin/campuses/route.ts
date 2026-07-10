/**
 * Admin campus management.
 *
 *   GET  /api/admin/campuses  — list ALL campuses (incl. inactive) with
 *                               per-campus user + item counts.
 *   POST /api/admin/campuses  — create a campus.
 *
 * Admin-only: the JWT role checked by middleware is only a hint, so every
 * handler re-reads the caller's role from the DB before doing anything.
 */
import { z } from "zod";
import { Prisma } from "@prisma/client";

import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, handleRouteError, ok, parseBody } from "@/lib/api";

// A hostname label: letters/digits/hyphens, dot-separated, with a TLD.
const DOMAIN_RE = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

const createSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug must be lowercase kebab-case (e.g. hi-tech)"
    ),
  emailDomains: z
    .array(
      z
        .string()
        .trim()
        .toLowerCase()
        // Be forgiving: accept "@gmail.com" or "gmail.com" (strip a leading @).
        .transform((d) => d.replace(/^@+/, ""))
        .refine((d) => DOMAIN_RE.test(d), "Not a valid domain")
    )
    .min(1, "At least one email domain is required")
    .max(5, "At most 5 email domains"),
  active: z.boolean().default(true),
});

export async function GET() {
  try {
    await requireAdmin();

    const campuses = await db.campus.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        emailDomains: true,
        active: true,
        visibleCampusIds: true,
        createdAt: true,
        _count: { select: { users: true, items: true } },
      },
    });

    return ok({
      campuses: campuses.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        emailDomains: c.emailDomains,
        active: c.active,
        visibleCampusIds: c.visibleCampusIds,
        createdAt: c.createdAt,
        userCount: c._count.users,
        itemCount: c._count.items,
      })),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin();

    const parsed = await parseBody(req, createSchema);
    if (parsed.error) return parsed.error;

    // De-dupe domains (post-lowercase) so ["a.edu","A.edu"] can't slip through.
    const emailDomains = Array.from(new Set(parsed.data.emailDomains));

    try {
      const campus = await db.campus.create({
        data: {
          name: parsed.data.name,
          slug: parsed.data.slug,
          emailDomains,
          active: parsed.data.active,
        },
        select: { id: true, name: true, slug: true },
      });
      return ok({ campus }, { status: 201 });
    } catch (err) {
      // Unique constraint on slug.
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        return badRequest("A campus with that slug already exists", {
          slug: "This slug is already taken",
        });
      }
      throw err;
    }
  } catch (err) {
    return handleRouteError(err);
  }
}
