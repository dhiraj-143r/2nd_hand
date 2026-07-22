import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  ChevronRight,
  Megaphone,
  Smartphone,
  Send,
  BarChart3,
  Clock,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { getCurrentUser, isAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata = { title: "Notifications · Admin" };

export default async function AdminNotificationsPage() {
  if (!isAdmin(await getCurrentUser())) notFound();

  const [
    totalDevices,
    androidDevices,
    totalUsers,
    usersWithTokens,
    totalNotificationsSent,
    recentLogs,
  ] = await Promise.all([
    db.pushToken.count(),
    db.pushToken.count({ where: { platform: "android" } }),
    db.user.count(),
    db.pushToken.groupBy({
      by: ["userId"],
      _count: { _all: true },
    }),
    db.notificationLog.count(),
    db.notificationLog.findMany({
      orderBy: { sentAt: "desc" },
      take: 30,
      select: {
        id: true,
        title: true,
        body: true,
        channels: true,
        recipientCount: true,
        deliveredInapp: true,
        deliveredPush: true,
        deliveredWhatsapp: true,
        deliveredEmail: true,
        status: true,
        sentAt: true,
        sentById: true,
        targetCampusId: true,
      },
    }),
  ]);

  // Get sender names
  const senderIds = [...new Set(recentLogs.map((l) => l.sentById))];
  const senders = await db.user.findMany({
    where: { id: { in: senderIds } },
    select: { id: true, name: true },
  });
  const senderMap = new Map(senders.map((s) => [s.id, s.name]));

  // Get campus names for targeting
  const campusIds = recentLogs
    .map((l) => l.targetCampusId)
    .filter((id) => id !== "ALL");
  const campuses =
    campusIds.length > 0
      ? await db.campus.findMany({
          where: { id: { in: campusIds } },
          select: { id: true, name: true },
        })
      : [];
  const campusMap = new Map(campuses.map((c) => [c.id, c.name]));

  const uniqueUsersWithPush = usersWithTokens.length;
  const adoptionRate =
    totalUsers > 0 ? Math.round((uniqueUsersWithPush / totalUsers) * 100) : 0;

  const stats: { label: string; value: string | number; icon: LucideIcon; description: string }[] = [
    {
      label: "Registered Devices",
      value: totalDevices,
      icon: Smartphone,
      description: `${androidDevices} Android`,
    },
    {
      label: "Users with Push",
      value: uniqueUsersWithPush,
      icon: Bell,
      description: `${adoptionRate}% adoption rate`,
    },
    {
      label: "Notifications Sent",
      value: totalNotificationsSent,
      icon: Send,
      description: "Total broadcasts",
    },
    {
      label: "Total Users",
      value: totalUsers,
      icon: BarChart3,
      description: `${totalUsers - uniqueUsersWithPush} without push`,
    },
  ];

  function formatDate(date: Date): string {
    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function channelBadges(channels: string[]) {
    const colors: Record<string, string> = {
      PUSH: "bg-green-500/10 text-green-500 border-green-500/20",
      INAPP: "bg-blue-500/10 text-blue-500 border-blue-500/20",
      WHATSAPP: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
      EMAIL: "bg-purple-500/10 text-purple-500 border-purple-500/20",
    };
    return channels.map((ch) => (
      <span
        key={ch}
        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${colors[ch] ?? "bg-muted text-muted-foreground border-border"}`}
      >
        {ch === "INAPP" ? "In-app" : ch === "PUSH" ? "Push" : ch === "WHATSAPP" ? "WhatsApp" : "Email"}
      </span>
    ));
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-6">
      <Link
        href="/admin"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Admin
      </Link>

      <div className="mb-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bell aria-hidden className="size-5 text-primary" />
          <h1 className="text-xl font-bold tracking-tight">
            Push Notifications
          </h1>
        </div>
        <Link
          href="/admin/broadcast"
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Send aria-hidden className="size-3.5" />
          Send notification
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-border/70 p-4"
          >
            <div className="mb-2 flex items-center gap-2">
              <span className="grid size-8 place-content-center rounded-lg bg-primary/10 text-primary">
                <stat.icon aria-hidden className="size-4" />
              </span>
            </div>
            <p className="text-2xl font-bold tracking-tight">{stat.value}</p>
            <p className="text-xs font-medium text-muted-foreground">
              {stat.label}
            </p>
            <p className="mt-0.5 text-[10px] text-muted-foreground/70">
              {stat.description}
            </p>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="mb-8 grid gap-3 sm:grid-cols-2">
        <Link
          href="/admin/broadcast"
          className="flex items-center gap-3 rounded-xl border border-border/70 p-4 transition-colors hover:bg-muted/50"
        >
          <span className="grid size-10 place-content-center rounded-lg bg-primary/10 text-primary">
            <Megaphone aria-hidden className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold">Compose Broadcast</h3>
            <p className="text-xs text-muted-foreground">
              Send to all users or targeted groups
            </p>
          </div>
          <ChevronRight
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground"
          />
        </Link>
        <div className="flex items-center gap-3 rounded-xl border border-border/70 p-4 opacity-60">
          <span className="grid size-10 place-content-center rounded-lg bg-muted text-muted-foreground">
            <Clock aria-hidden className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold">
              Schedule{" "}
              <Badge variant="secondary" className="ml-1 text-[10px]">
                Soon
              </Badge>
            </h3>
            <p className="text-xs text-muted-foreground">
              Set up time-based notifications
            </p>
          </div>
        </div>
      </div>

      {/* Notification History */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Recent Activity</h2>
          <Badge variant="secondary">{totalNotificationsSent} total</Badge>
        </div>

        {recentLogs.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border px-6 py-16 text-center">
            <div className="flex size-14 items-center justify-center rounded-full border border-primary/20 bg-accent">
              <Send aria-hidden className="size-7 text-primary" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold">
                No notifications sent yet
              </h2>
              <p className="text-sm text-muted-foreground">
                Compose your first broadcast to see it here.
              </p>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70">
            {recentLogs.map((log) => {
              const totalDelivered =
                log.deliveredInapp +
                log.deliveredPush +
                log.deliveredWhatsapp +
                log.deliveredEmail;
              return (
                <div
                  key={log.id}
                  className="px-4 py-3.5 transition-colors hover:bg-muted/30"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold leading-tight">
                        {log.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {log.body}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        log.status === "SENT"
                          ? "bg-green-500/10 text-green-500"
                          : log.status === "FAILED"
                            ? "bg-red-500/10 text-red-500"
                            : "bg-yellow-500/10 text-yellow-500"
                      }`}
                    >
                      {log.status}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {channelBadges(log.channels)}
                    <span className="text-[10px] text-muted-foreground">
                      →{" "}
                      <span className="font-medium text-foreground/80">
                        {log.recipientCount}
                      </span>{" "}
                      recipients
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      •{" "}
                      <span className="font-medium text-foreground/80">
                        {totalDelivered}
                      </span>{" "}
                      delivered
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex flex-wrap gap-3 text-[10px] text-muted-foreground/70">
                      {log.deliveredPush > 0 && (
                        <span>📱 {log.deliveredPush} push</span>
                      )}
                      {log.deliveredInapp > 0 && (
                        <span>🔔 {log.deliveredInapp} in-app</span>
                      )}
                      {log.deliveredWhatsapp > 0 && (
                        <span>💬 {log.deliveredWhatsapp} WhatsApp</span>
                      )}
                      {log.deliveredEmail > 0 && (
                        <span>📧 {log.deliveredEmail} email</span>
                      )}
                    </div>
                    <span className="shrink-0 text-[10px] text-muted-foreground/70">
                      {formatDate(log.sentAt)} ·{" "}
                      {senderMap.get(log.sentById) ?? "Admin"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
