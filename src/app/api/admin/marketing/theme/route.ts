/**
 * Admin theme toggle configuration API.
 *
 *   GET  /api/admin/marketing/theme — fetch current config
 *   PUT  /api/admin/marketing/theme — update config
 */
import { z } from "zod";

import { requireAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok, parseBody } from "@/lib/api";

const updateSchema = z.object({
  themeToggleAnimated: z.boolean().optional(),
  themeToggleStyle: z.enum(["spin", "flip", "fade"]).optional(),
  defaultTheme: z.enum(["light", "dark", "system"]).optional(),
  themeToggleVisible: z.boolean().optional(),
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
      themeToggleAnimated: config.themeToggleAnimated,
      themeToggleStyle: config.themeToggleStyle,
      defaultTheme: config.defaultTheme,
      themeToggleVisible: config.themeToggleVisible,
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
      themeToggleAnimated: config.themeToggleAnimated,
      themeToggleStyle: config.themeToggleStyle,
      defaultTheme: config.defaultTheme,
      themeToggleVisible: config.themeToggleVisible,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
