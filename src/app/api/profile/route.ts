/**
 * PATCH /api/profile — edit own profile (name, hostel, bio, avatarUrl).
 * Avatar URLs must come from our own upload pipeline (or be cleared) so a
 * profile can never point at an arbitrary external image.
 */
import { z } from "zod";
import { Category } from "@prisma/client";

import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, handleRouteError, ok, parseBody } from "@/lib/api";
import { isOwnedUploadUrl } from "@/lib/storage";
import { phoneSchema } from "@/lib/validators/phone";

const profileSchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(60, "Name is too long"),
  hostel: z.string().trim().max(40, "Hostel name is too long").optional().or(z.literal("")),
  bio: z.string().trim().max(300, "Bio must be 300 characters or fewer").optional().or(z.literal("")),
  avatarUrl: z.string().max(300).optional().nullable(),
  // WhatsApp alerts — all optional. phone "" clears the number.
  phone: phoneSchema.optional(),
  whatsappOptIn: z.boolean().optional(),
  alertCategories: z.array(z.nativeEnum(Category)).max(9).optional(),
});

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const parsed = await parseBody(req, profileSchema);
    if (parsed.error) return parsed.error;
    const { name, hostel, bio, avatarUrl, phone, whatsappOptIn, alertCategories } =
      parsed.data;

    // Accept only cleared values or URLs from our own upload pipeline (local
    // /uploads/... or the configured S3/CDN base). Never an arbitrary URL.
    if (!(avatarUrl === undefined || avatarUrl === null || avatarUrl === "" || isOwnedUploadUrl(avatarUrl))) {
      return badRequest("Invalid avatar image");
    }
    // Opting in makes no sense without a number (either just provided or
    // already on file).
    if (whatsappOptIn) {
      const existing =
        phone !== undefined
          ? phone
          : (
              await db.user.findUnique({
                where: { id: user.id },
                select: { phone: true },
              })
            )?.phone;
      if (!existing) {
        return badRequest("Add a WhatsApp number to turn on alerts", {
          phone: "Required for WhatsApp alerts",
        });
      }
    }

    const updated = await db.user.update({
      where: { id: user.id },
      data: {
        name,
        hostel: hostel || null,
        bio: bio || null,
        ...(avatarUrl !== undefined ? { avatarUrl: avatarUrl || null } : {}),
        ...(phone !== undefined ? { phone } : {}),
        // Clearing the number always turns alerts off.
        ...(phone === null
          ? { whatsappOptIn: false }
          : whatsappOptIn !== undefined
            ? { whatsappOptIn }
            : {}),
        ...(alertCategories !== undefined ? { alertCategories } : {}),
      },
      select: {
        id: true,
        name: true,
        hostel: true,
        bio: true,
        avatarUrl: true,
        phone: true,
        whatsappOptIn: true,
        alertCategories: true,
      },
    });

    return ok({ user: updated });
  } catch (err) {
    return handleRouteError(err);
  }
}
