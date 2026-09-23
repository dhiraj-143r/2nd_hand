/**
 * Admin category icons configuration API.
 *
 *   GET  /api/admin/marketing/categories — fetch current config
 *   PUT  /api/admin/marketing/categories — update config
 */
import { z } from "zod";

import { requireAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { handleRouteError, ok, parseBody } from "@/lib/api";

const colorMapSchema = z.record(
  z.string(),
  z.string().regex(/^#[0-9a-fA-F]{6}$/)
);

const updateSchema = z.object({
  categoryAnimEnabled: z.boolean().optional(),
  categoryAnimStyle: z.enum(["bounce", "pulse", "none"]).optional(),
  categoryColors: colorMapSchema.nullable().optional(),
});

async function getOrCreateConfig() {
  let config = await db.siteConfig.findUnique({ where: { id: "global" } });
  if (!config) {
    config = await db.siteConfig.create({ data: { id: "global" } });
  }
  return config;
}

export async function GET() {
  try {
    await requireAdminOrMarketing();
    const config = await getOrCreateConfig();
    return ok({
      categoryAnimEnabled: config.categoryAnimEnabled,
      categoryAnimStyle: config.categoryAnimStyle,
      categoryColors: config.categoryColors,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(req: Request) {
  try {
    await requireAdminOrMarketing();
    const parsed = await parseBody(req, updateSchema);
    if (parsed.error) return parsed.error;

    await getOrCreateConfig();

    const { categoryColors, ...rest } = parsed.data;

    const config = await db.siteConfig.update({
      where: { id: "global" },
      data: {
        ...rest,
        ...(categoryColors !== undefined
          ? { categoryColors: categoryColors ?? Prisma.JsonNull }
          : {}),
      },
    });

    return ok({
      categoryAnimEnabled: config.categoryAnimEnabled,
      categoryAnimStyle: config.categoryAnimStyle,
      categoryColors: config.categoryColors,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
