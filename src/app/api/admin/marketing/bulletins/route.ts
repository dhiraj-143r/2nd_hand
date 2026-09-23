/**
 * Admin CRUD for bulletin board announcements.
 * GET  — list all bulletins (including inactive/expired) for admin table
 * POST — create a new bulletin + optionally push-notify all users
 * PUT  — update an existing bulletin
 */
import { z } from "zod";
import { requireAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok, parseBody, badRequest } from "@/lib/api";
import { sendPushToUsers } from "@/lib/push";

const createSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  body: z.string().min(1, "Body is required").max(5000),
  images: z.array(z.string().url()).max(3).default([]),
  linkUrl: z.string().url().nullable().optional(),
  linkLabel: z.string().max(60).nullable().optional(),
  campusId: z.string().nullable().optional(),
  pinned: z.boolean().default(false),
  expiresAt: z.string().datetime().nullable().optional(),
  /** Whether to send push notification + in-app notification on publish. */
  sendNotification: z.boolean().default(true),
});

const updateSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(200).optional(),
  body: z.string().min(1).max(5000).optional(),
  images: z.array(z.string().url()).max(3).optional(),
  linkUrl: z.string().url().nullable().optional(),
  linkLabel: z.string().max(60).nullable().optional(),
  campusId: z.string().nullable().optional(),
  active: z.boolean().optional(),
  pinned: z.boolean().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

export async function GET() {
  try {
    await requireAdminOrMarketing();
    const bulletins = await db.bulletin.findMany({
      orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }],
    });
    return ok({ bulletins });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdminOrMarketing();
    const parsed = await parseBody(req, createSchema);
    if (parsed.error) return parsed.error;

    const { sendNotification, expiresAt, ...rest } = parsed.data;

    const bulletin = await db.bulletin.create({
      data: {
        ...rest,
        createdById: admin.id,
        ...(expiresAt !== undefined && {
          expiresAt: expiresAt ? new Date(expiresAt) : null,
        }),
      },
    });

    // --- Send notifications if requested ---
    let pushDelivered = 0;
    let inappCreated = 0;

    if (sendNotification) {
      // Build user targeting
      const where = rest.campusId ? { campusId: rest.campusId } : {};
      const recipients = await db.user.findMany({
        where,
        select: { id: true },
      });

      if (recipients.length > 0) {
        const userIds = recipients.map((u) => u.id);

        // In-app notifications
        try {
          const created = await db.notification.createMany({
            data: userIds.map((userId) => ({
              userId,
              type: "SYSTEM" as const,
              payload: {
                title: `📢 ${rest.title}`,
                body:
                  rest.body.length > 200
                    ? rest.body.slice(0, 200) + "…"
                    : rest.body,
              },
            })),
          });
          inappCreated = created.count;
        } catch (err) {
          console.error("[bulletins] in-app notification failed:", err);
        }

        // Push notifications
        try {
          pushDelivered = await sendPushToUsers(userIds, {
            title: `📢 ${rest.title}`,
            body:
              rest.body.length > 200
                ? rest.body.slice(0, 200) + "…"
                : rest.body,
            data: { type: "BULLETIN", url: "/browse" },
          });
        } catch (err) {
          console.error("[bulletins] push send failed:", err);
        }
      }
    }

    return ok({ bulletin, notifications: { inapp: inappCreated, push: pushDelivered } });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(req: Request) {
  try {
    await requireAdminOrMarketing();
    const parsed = await parseBody(req, updateSchema);
    if (parsed.error) return parsed.error;

    const { id, expiresAt, ...rest } = parsed.data;
    const existing = await db.bulletin.findUnique({ where: { id } });
    if (!existing) return badRequest("Bulletin not found");

    const updated = await db.bulletin.update({
      where: { id },
      data: {
        ...rest,
        ...(expiresAt !== undefined && {
          expiresAt: expiresAt ? new Date(expiresAt) : null,
        }),
      },
    });
    return ok({ bulletin: updated });
  } catch (err) {
    return handleRouteError(err);
  }
}
