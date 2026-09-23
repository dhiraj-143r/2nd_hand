import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Megaphone } from "lucide-react";

import { getCurrentUser, isAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { AnnouncementsManager } from "@/components/admin/announcements-manager";

export const metadata = { title: "Announcements" };

export default async function AnnouncementsAdminPage() {
  if (!(await isAdminOrMarketing(await getCurrentUser()))) notFound();

  const [announcements, campuses] = await Promise.all([
    db.announcement.findMany({
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    }),
    db.campus.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 md:px-6">
      <Link
        href="/admin/marketing"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Marketing
      </Link>
      <div className="mb-5 flex items-center gap-2">
        <Megaphone aria-hidden className="size-5 text-primary" />
        <h1 className="text-xl font-bold tracking-tight">Announcements</h1>
      </div>

      <AnnouncementsManager
        initial={announcements.map((a) => ({
          ...a,
          startsAt: a.startsAt.toISOString(),
          expiresAt: a.expiresAt?.toISOString() ?? null,
          createdAt: a.createdAt.toISOString(),
          updatedAt: a.updatedAt.toISOString(),
        }))}
        campuses={campuses}
      />
    </div>
  );
}
