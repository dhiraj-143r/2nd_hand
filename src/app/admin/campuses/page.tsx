import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2 } from "lucide-react";

import { CampusManager } from "@/components/admin/campus-manager";
import { getCurrentUser, isAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata = { title: "Campuses" };

export default async function AdminCampusesPage() {
  if (!isAdmin(await getCurrentUser())) notFound();

  const rows = await db.campus.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      emailDomains: true,
      active: true,
      visibleCampusIds: true,
      requireVerificationToSell: true,
      requireApprovalToList: true,
      whatsappNewItemAlerts: true,
      whatsappMessageAlerts: true,
      users: {
        where: { campusRoleTitle: { not: null } },
        select: {
          email: true,
          name: true,
          campusRoleTitle: true,
        },
      },
      _count: { select: { users: true, items: true } },
    },
  });

  const campuses = rows.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    emailDomains: c.emailDomains,
    active: c.active,
    visibleCampusIds: c.visibleCampusIds,
    requireVerificationToSell: c.requireVerificationToSell,
    requireApprovalToList: c.requireApprovalToList,
    whatsappNewItemAlerts: c.whatsappNewItemAlerts,
    whatsappMessageAlerts: c.whatsappMessageAlerts,
    userCount: c._count.users,
    itemCount: c._count.items,
    representatives: c.users.map((u) => ({
      email: u.email,
      name: u.name,
      title: u.campusRoleTitle!,
    })),
  }));

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-6">
      <Link
        href="/admin"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Admin
      </Link>
      <div className="mb-5 flex items-center gap-2">
        <Building2 aria-hidden className="size-5 text-primary" />
        <h1 className="text-xl font-bold tracking-tight">Campuses</h1>
      </div>

      <CampusManager campuses={campuses} />
    </div>
  );
}
