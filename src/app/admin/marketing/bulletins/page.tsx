import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Megaphone } from "lucide-react";

import { BulletinsManager } from "@/components/admin/bulletins-manager";
import { getCurrentUser, isAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata = { title: "Bulletins · Admin" };

export default async function AdminBulletinsPage() {
  if (!(await isAdminOrMarketing(await getCurrentUser()))) notFound();

  const campuses = await db.campus.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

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
        <h1 className="text-xl font-bold tracking-tight">Bulletins</h1>
      </div>

      <BulletinsManager campuses={campuses} />
    </div>
  );
}
