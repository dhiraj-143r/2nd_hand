import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { ApprovalActions } from "@/components/admin/approval-actions";
import { getCurrentUser, isAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatPrice, timeAgo } from "@/lib/format";

export const metadata = { title: "Approvals" };

export default async function AdminApprovalsPage() {
  if (!isAdmin(await getCurrentUser())) notFound();

  const [pendingItems, campuses] = await Promise.all([
    db.item.findMany({
      where: { status: "PENDING_APPROVAL" },
      orderBy: { createdAt: "asc" }, // oldest first — FIFO
      include: {
        seller: { select: { id: true, name: true, email: true } },
        campus: { select: { id: true, name: true } },
        images: {
          orderBy: { position: "asc" },
          take: 1,
          select: { url: true },
        },
      },
    }),
    db.campus.findMany({
      where: { requireApprovalToList: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const items = pendingItems.map((item) => ({
    id: item.id,
    title: item.title,
    price: item.price,
    category: item.category,
    condition: item.condition,
    description: item.description,
    createdAt: item.createdAt.toISOString(),
    coverUrl: item.images[0]?.url ?? null,
    seller: {
      id: item.seller.id,
      name: item.seller.name,
      email: item.seller.email,
    },
    campus: item.campus
      ? { id: item.campus.id, name: item.campus.name }
      : null,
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
        <ClipboardCheck aria-hidden className="size-5 text-primary" />
        <h1 className="text-xl font-bold tracking-tight">Approvals</h1>
        <Badge variant="secondary" className="ml-1">
          {items.length} pending
        </Badge>
      </div>

      <ApprovalActions
        items={items}
        campuses={campuses}
      />
    </div>
  );
}
