import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Target } from "lucide-react";

import { getCurrentUser, isAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { DealManager } from "@/components/admin/deal-manager";

export const metadata = { title: "Deal of the Day" };

export default async function DealAdminPage() {
  if (!(await isAdminOrMarketing(await getCurrentUser()))) notFound();

  const [deals, campuses] = await Promise.all([
    db.dealOfDay.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        item: {
          select: {
            id: true,
            title: true,
            price: true,
            status: true,
            images: { select: { url: true }, orderBy: { position: "asc" }, take: 1 },
          },
        },
      },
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
        <Target aria-hidden className="size-5 text-primary" />
        <h1 className="text-xl font-bold tracking-tight">Deal of the Day</h1>
      </div>

      <DealManager
        initial={deals.map((d) => ({
          id: d.id,
          badgeText: d.badgeText,
          glowColor: d.glowColor,
          expiresAt: d.expiresAt.toISOString(),
          active: d.active,
          campusId: d.campusId,
          itemId: d.item.id,
          itemTitle: d.item.title,
          itemPrice: d.item.price,
          itemStatus: d.item.status,
          itemImage: d.item.images[0]?.url ?? null,
        }))}
        campuses={campuses}
      />
    </div>
  );
}
