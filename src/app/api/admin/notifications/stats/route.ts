/**
 * Admin push notification stats API.
 *
 *   GET /api/admin/notifications/stats — aggregate device registrations,
 *       notification history counts, and delivery metrics.
 */
import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { handleRouteError, ok } from "@/lib/api";

export async function GET() {
  try {
    await requireAdmin();

    const [
      totalDevices,
      androidDevices,
      totalNotificationsSent,
      totalRecipients,
      totalPushDelivered,
      recentLogs,
    ] = await Promise.all([
      db.pushToken.count(),
      db.pushToken.count({ where: { platform: "android" } }),
      db.notificationLog.count(),
      db.notificationLog.aggregate({ _sum: { recipientCount: true } }),
      db.notificationLog.aggregate({ _sum: { deliveredPush: true } }),
      db.notificationLog.findMany({
        orderBy: { sentAt: "desc" },
        take: 50,
        select: {
          id: true,
          title: true,
          body: true,
          imageUrl: true,
          deepLink: true,
          priority: true,
          targetCampusId: true,
          targetCategories: true,
          channels: true,
          recipientCount: true,
          deliveredInapp: true,
          deliveredPush: true,
          deliveredWhatsapp: true,
          deliveredEmail: true,
          status: true,
          sentAt: true,
          sentById: true,
        },
      }),
    ]);

    // Get sender names for the logs
    const senderIds = [...new Set(recentLogs.map((l) => l.sentById))];
    const senders = await db.user.findMany({
      where: { id: { in: senderIds } },
      select: { id: true, name: true },
    });
    const senderMap = new Map(senders.map((s) => [s.id, s.name]));

    const logsWithSender = recentLogs.map((log) => ({
      ...log,
      sentAt: log.sentAt.toISOString(),
      sentByName: senderMap.get(log.sentById) ?? "Unknown",
    }));

    return ok({
      devices: {
        total: totalDevices,
        android: androidDevices,
        ios: 0, // future
        web: 0, // future
      },
      history: {
        totalSent: totalNotificationsSent,
        totalRecipients: totalRecipients._sum.recipientCount ?? 0,
        totalPushDelivered: totalPushDelivered._sum.deliveredPush ?? 0,
      },
      recentLogs: logsWithSender,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
