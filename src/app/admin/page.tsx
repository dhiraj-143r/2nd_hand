import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Building2,
  ChevronRight,
  ClipboardCheck,
  Download,
  HardDrive,
  Megaphone,
  MessageSquareHeart,
  MessagesSquare,
  Palette,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCurrentUser, isAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { PdfDownloadButton } from "@/components/admin/pdf-download-button";

export const metadata = { title: "Admin" };

interface Tile {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
  badge?: string;
}

export default async function AdminPage() {
  // Admin gate: role ADMIN *and* email on the server ADMIN_EMAILS allowlist.
  // Everyone else (incl. unauthenticated) gets a 404 — the admin area is
  // invisible, not just protected.
  if (!isAdmin(await getCurrentUser())) notFound();

  const [openReports, openChatReports, campusCount, newFeedback, totalUsers, pushDevices, appDownloads, pendingApprovals] =
    await Promise.all([
      db.report.count({ where: { status: "OPEN" } }),
      db.conversationReport.count({ where: { status: "OPEN" } }),
      db.campus.count(),
      db.feedback.count({ where: { readAt: null } }),
      db.user.count(),
      db.pushToken.count(),
      db.appDownload.count(),
      db.item.count({ where: { status: "PENDING_APPROVAL" } }),
    ]);

  const tiles: Tile[] = [
    {
      href: "/admin/stats",
      title: "Stats & activity",
      description: "Live activity feed, signups, sales, top listings and sellers.",
      icon: TrendingUp,
    },
    {
      href: "/admin/users",
      title: "Users",
      description: "Total users, Google vs email signups, per-campus breakdown.",
      icon: Users,
      badge: `${totalUsers}`,
    },
    {
      href: "/admin/users/directory",
      title: "User Directory",
      description: "Searchable, paginated directory of all users with activity stats.",
      icon: Users,
    },
    {
      href: "/admin/moderation",
      title: "Moderation",
      description: "Review reported listings and take them down or dismiss.",
      icon: ShieldCheck,
      badge: `${openReports} open`,
    },
    {
      href: "/admin/chat-reports",
      title: "Chat reports",
      description:
        "Review reported conversations. Only reported chats can be opened.",
      icon: MessagesSquare,
      badge: `${openChatReports} open`,
    },
    {
      href: "/admin/approvals",
      title: "Approvals",
      description: "Review and approve new listings before they go live.",
      icon: ClipboardCheck,
      badge: pendingApprovals > 0 ? `${pendingApprovals} pending` : undefined,
    },
    {
      href: "/admin/campuses",
      title: "Campuses",
      description: "Manage campuses, email domains and cross-campus visibility.",
      icon: Building2,
      badge: `${campusCount}`,
    },
    {
      href: "/admin/feedback",
      title: "Feedback",
      description: "Suggestions and bug reports from students. Admin-only.",
      icon: MessageSquareHeart,
      badge: newFeedback > 0 ? `${newFeedback} new` : undefined,
    },
    {
      href: "/admin/broadcast",
      title: "Broadcast",
      description: "Send an announcement to students by campus and interest.",
      icon: Megaphone,
    },
    {
      href: "/admin/notifications",
      title: "Push Notifications",
      description: "Device registrations, delivery stats, and notification history.",
      icon: Bell,
      badge: `${pushDevices} devices`,
    },
    {
      href: "/admin/storage",
      title: "Storage",
      description: "Total image storage used, object count and provider.",
      icon: HardDrive,
    },
    {
      href: "https://analytics.google.com",
      title: "Analytics ↗",
      description: "Google Analytics — visitors, page views, traffic sources.",
      icon: BarChart3,
    },
    {
      href: "/admin/app-analytics",
      title: "App Analytics",
      description: "APK downloads, device registrations, campus adoption.",
      icon: Smartphone,
      badge: `${appDownloads} downloads`,
    },
    {
      href: "/admin/marketing",
      title: "Marketing",
      description: "Splash screen, announcements, deals, greetings and activity toasts.",
      icon: Palette,
    },
    {
      href: "/admin/marketing-team",
      title: "Marketing Team",
      description: "Manage email access for your marketing team members.",
      icon: Users,
    },
  ];

  return (
    <div id="admin-root-dashboard" className="mx-auto w-full max-w-3xl px-4 py-6 md:px-6 bg-background">
      <Button
        variant="ghost"
        size="sm"
        className="-ml-4 mb-4 text-muted-foreground"
        render={<Link href="/profile" />}
        data-html2canvas-ignore="true"
      >
        <ArrowLeft aria-hidden className="mr-2 size-4" />
        Back to profile
      </Button>
      <div className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck aria-hidden className="size-5 text-primary" />
          <h1 className="text-xl font-bold tracking-tight">Admin</h1>
        </div>
        <PdfDownloadButton targetId="admin-root-dashboard" filename="Admin_Dashboard.pdf" />
      </div>

      <ul className="space-y-3">
        {tiles.map((tile) => (
          <li key={tile.href}>
            <Link
              href={tile.href}
              className="flex items-center gap-4 rounded-xl border border-border/70 p-4 transition-colors hover:bg-muted/50"
            >
              <span className="grid size-11 shrink-0 place-content-center rounded-lg bg-primary/10 text-primary">
                <tile.icon aria-hidden className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold">{tile.title}</h2>
                  {tile.badge && (
                    <Badge variant="secondary" className="shrink-0">
                      {tile.badge}
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {tile.description}
                </p>
              </div>
              <ChevronRight
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
