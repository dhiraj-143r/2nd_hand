/**
 * Admin skeleton/shimmer configuration API.
 *
 *   GET  /api/admin/marketing/skeleton — fetch current config
 *   PUT  /api/admin/marketing/skeleton — update config
 */
import { z } from "zod";

import { requireAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok, parseBody } from "@/lib/api";

const updateSchema = z.object({
  shimmerEnabled: z.boolean().optional(),
  shimmerSpeed: z.enum(["slow", "normal", "fast"]).optional(),
  shimmerStyle: z.enum(["sweep", "pulse", "wave"]).optional(),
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
      shimmerEnabled: config.shimmerEnabled,
      shimmerSpeed: config.shimmerSpeed,
      shimmerStyle: config.shimmerStyle,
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

    const config = await db.siteConfig.update({
      where: { id: "global" },
      data: parsed.data,
    });

    return ok({
      shimmerEnabled: config.shimmerEnabled,
      shimmerSpeed: config.shimmerSpeed,
      shimmerStyle: config.shimmerStyle,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
