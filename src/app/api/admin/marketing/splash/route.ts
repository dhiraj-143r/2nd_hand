/**
 * Admin splash screen configuration API.
 *
 *   GET  /api/admin/marketing/splash — fetch current splash config
 *   PUT  /api/admin/marketing/splash — update splash config
 */
import { z } from "zod";

import { requireAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok, parseBody } from "@/lib/api";

const updateSchema = z.object({
  splashEnabled: z.boolean().optional(),
  splashLogoUrl: z.string().url().nullable().optional(),
  splashTagline: z.string().min(1).max(100).optional(),
  splashBgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  splashAccentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  splashDurationMs: z.number().int().min(500).max(5000).optional(),
  splashAnimation: z.enum(["typewriter", "fade", "bounce"]).optional(),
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
      splashEnabled: config.splashEnabled,
      splashLogoUrl: config.splashLogoUrl,
      splashTagline: config.splashTagline,
      splashBgColor: config.splashBgColor,
      splashAccentColor: config.splashAccentColor,
      splashDurationMs: config.splashDurationMs,
      splashAnimation: config.splashAnimation,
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

    // Ensure the row exists before updating.
    await getOrCreateConfig();

    const config = await db.siteConfig.update({
      where: { id: "global" },
      data: parsed.data,
    });

    return ok({
      splashEnabled: config.splashEnabled,
      splashLogoUrl: config.splashLogoUrl,
      splashTagline: config.splashTagline,
      splashBgColor: config.splashBgColor,
      splashAccentColor: config.splashAccentColor,
      splashDurationMs: config.splashDurationMs,
      splashAnimation: config.splashAnimation,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
