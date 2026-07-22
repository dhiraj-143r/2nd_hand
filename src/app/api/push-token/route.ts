/**
 * Push token registration API.
 *
 *   POST /api/push-token   — Register or refresh an FCM token for the
 *                             authenticated user.
 *   DELETE /api/push-token  — Remove a token (on logout / uninstall).
 *
 * Tokens are upserted on the `token` field so re-registrations (e.g. app
 * restart) don't create duplicates.
 */
import { z } from "zod";

import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, handleRouteError, ok, parseBody } from "@/lib/api";

const registerSchema = z.object({
  token: z.string().trim().min(10, "Invalid token"),
  platform: z.enum(["android", "ios", "web"]).default("android"),
});

const deleteSchema = z.object({
  token: z.string().trim().min(10, "Invalid token"),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const parsed = await parseBody(req, registerSchema);
    if (parsed.error) return parsed.error;

    const { token, platform } = parsed.data;

    // Upsert: if the token already exists (same device re-registering),
    // just update the userId (in case the device switched accounts) and
    // the updatedAt timestamp.
    await db.pushToken.upsert({
      where: { token },
      create: {
        userId: user.id,
        token,
        platform,
      },
      update: {
        userId: user.id,
        platform,
        updatedAt: new Date(),
      },
    });

    return ok({ registered: true });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    await requireUser();
    const parsed = await parseBody(req, deleteSchema);
    if (parsed.error) return parsed.error;

    const { token } = parsed.data;

    // Silently ignore if the token doesn't exist (idempotent).
    await db.pushToken.deleteMany({ where: { token } });

    return ok({ removed: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
