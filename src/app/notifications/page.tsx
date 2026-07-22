import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Heart,
  MessageCircle,
  Megaphone,
  PartyPopper,
  Sparkles,
  Star,
  type LucideIcon,
} from "lucide-react";

import { MarkAllReadButton } from "@/components/notifications/mark-all-read";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { NotificationType } from "@prisma/client";

export const metadata = { title: "Notifications" };

type Payload = Record<string, unknown>;

function str(payload: Payload, key: string): string | null {
  const v = payload[key];
  return typeof v === "string" && v.length > 0 ? v : null;
}

/** Presentation per type: icon + human message + destination. */
function present(type: NotificationType, payload: Payload): {
  icon: LucideIcon;
  text: string;
  href: string;
  /** Optional secondary line (e.g. broadcast body). */
  detail?: string;
} {
  const itemTitle = str(payload, "itemTitle") ?? "your listing";
  const itemId = str(payload, "itemId");
  switch (type) {
    case "NEW_MESSAGE": {
      const from = str(payload, "fromName") ?? "Someone";
      const conversationId = str(payload, "conversationId");
      return {
        icon: MessageCircle,
        text: `${from} sent you a message about “${itemTitle}”`,
        href: conversationId ? `/chats/${conversationId}` : "/chats",
      };
    }
    case "ITEM_FAVORITED": {
      const by = str(payload, "byName") ?? "Someone";
      return {
        icon: Heart,
        text: `${by} saved “${itemTitle}”`,
        href: itemId ? `/items/${itemId}` : "/my-listings",
      };
    }
    case "ITEM_SOLD":
      return {
        icon: PartyPopper,
        text: `“${itemTitle}” you saved has been sold`,
        href: itemId ? `/items/${itemId}` : "/favorites",
      };
    case "REVIEW_RECEIVED":
      return {
        icon: Star,
        text: `You received a new review`,
        href: "/profile",
      };
    case "NEW_ITEM_ALERT":
      return {
        icon: Sparkles,
        text: `New on campus: “${itemTitle}”`,
        href: itemId ? `/items/${itemId}` : "/browse",
      };
    case "SYSTEM":
      // Admin broadcasts store { title, body }. Show the title as the headline
      // and the body as a secondary line.
      return {
        icon: Megaphone,
        text: str(payload, "title") ?? str(payload, "message") ?? "Announcement",
        detail: str(payload, "body") ?? undefined,
        href: "/notifications",
      };
    default:
      return {
        icon: Bell,
        text: str(payload, "message") ?? "You have a new notification",
        href: "/notifications",
      };
  }
}

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/notifications");

  const notifications = await db.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  const unreadCount = notifications.filter((n) => !n.readAt).length;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 md:px-6">
      <Link href="/profile" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft aria-hidden className="size-4" />
        Profile
      </Link>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight">Notifications</h1>
        {unreadCount > 0 && <MarkAllReadButton />}
      </div>

      {notifications.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border px-6 py-16 text-center">
          <div className="flex size-14 items-center justify-center rounded-full border border-primary/20 bg-accent">
            <Bell aria-hidden className="size-7 text-primary" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold">Nothing here yet</h2>
            <p className="text-sm text-muted-foreground">
              Messages, saves, and updates about your listings will show up
              here.
            </p>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70">
          {notifications.map((n) => {
            const { icon: Icon, text, href, detail } = present(
              n.type,
              (n.payload ?? {}) as Payload
            );
            const unread = !n.readAt;
            return (
              <li key={n.id}>
                <Link
                  href={href}
                  className={cn(
                    "flex items-start gap-3 px-4 py-3.5 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                    unread && "bg-accent/40"
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full",
                      unread
                        ? "bg-primary/10 text-primary"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    <Icon aria-hidden className="size-4.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        "block text-sm",
                        unread ? "font-semibold" : "text-foreground/90"
                      )}
                    >
                      {text}
                    </span>
                    {detail && (
                      <span className="mt-0.5 block text-sm whitespace-pre-wrap text-muted-foreground">
                        {detail}
                      </span>
                    )}
                    <span
                      suppressHydrationWarning
                      className="mt-0.5 block text-xs text-muted-foreground"
                    >
                      {timeAgo(n.createdAt)}
                    </span>
                  </span>
                  {unread && (
                    <span
                      aria-label="Unread"
                      className="mt-2 size-2 shrink-0 rounded-full bg-primary"
                    />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
