/**
 * Admin-only API for managing the marketing-team email allowlist.
 *
 *   GET  /api/admin/marketing-team — returns the current list of emails.
 *   PUT  /api/admin/marketing-team — replaces the list with a new set of emails.
 *
 * Only full admins can manage this (NOT marketing users themselves).
 */
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/session";
import { clearMarketingCache } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok, parseBody } from "@/lib/api";

const CONFIG_KEY = "marketing_emails";

export async function GET() {
  try {
    await requireAdmin();

    const row = await db.appConfig.findUnique({
      where: { key: CONFIG_KEY },
      select: { value: true, updatedAt: true },
    });

    const emails = row?.value
      ? row.value
          .split(",")
          .map((e: string) => e.trim().toLowerCase())
          .filter(Boolean)
      : [];

    return ok({ emails, updatedAt: row?.updatedAt ?? null });
  } catch (err) {
    return handleRouteError(err);
  }
}

const putSchema = z.object({
  emails: z.array(z.string().email("Invalid email address")).max(20),
});

export async function PUT(req: Request) {
  try {
    await requireAdmin();

    const parsed = await parseBody(req, putSchema);
    if (parsed.error) return parsed.error;

    const normalised = parsed.data.emails
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    const value = normalised.join(",");

    await db.appConfig.upsert({
      where: { key: CONFIG_KEY },
      update: { value },
      create: { key: CONFIG_KEY, value },
    });

    // Bust the in-memory cache so the new list takes effect immediately
    clearMarketingCache();

    return ok({ emails: normalised });
  } catch (err) {
    return handleRouteError(err);
  }
}
