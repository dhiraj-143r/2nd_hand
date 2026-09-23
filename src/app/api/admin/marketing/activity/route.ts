/**
 * Admin activity toast configuration API.
 *
 *   GET  /api/admin/marketing/activity — fetch current config
 *   PUT  /api/admin/marketing/activity — update config
 */
import { z } from "zod";

import { requireAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok, parseBody } from "@/lib/api";

const updateSchema = z.object({
  activityToastsEnabled: z.boolean().optional(),
  activityToastTypes: z.array(
    z.enum(["new_listing", "item_sold", "signup", "price_drop", "favorited"])
  ).optional(),
  activityToastInterval: z.number().int().min(5).max(120).optional(),
  activityToastMax: z.number().int().min(1).max(50).optional(),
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
      activityToastsEnabled: config.activityToastsEnabled,
      activityToastTypes: config.activityToastTypes,
      activityToastInterval: config.activityToastInterval,
      activityToastMax: config.activityToastMax,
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
      activityToastsEnabled: config.activityToastsEnabled,
      activityToastTypes: config.activityToastTypes,
      activityToastInterval: config.activityToastInterval,
      activityToastMax: config.activityToastMax,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
