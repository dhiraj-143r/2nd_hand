import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, ArrowLeft } from "lucide-react";

import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { Button } from "@/components/ui/button";
import { ListingsTabs, type MyListing } from "./listings-tabs";

export const metadata: Metadata = {
  title: "My listings · FARZii",
  description: "Manage everything you're selling on FARZii.",
};

export default async function MyListingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/my-listings");

  const items = await db.item.findMany({
    where: { sellerId: user.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      price: true,
      status: true,
      createdAt: true,
      soldAt: true,
      approvalNote: true,
      images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
      _count: { select: { favorites: true } },
    },
  });

  const listings: MyListing[] = items.map((item) => ({
    id: item.id,
    title: item.title,
    price: item.price,
    status: item.status,
    createdAt: item.createdAt.toISOString(),
    soldAt: item.soldAt?.toISOString() ?? null,
    coverUrl: item.images[0]?.url ?? null,
    favoritesCount: item._count.favorites,
    approvalNote: item.approvalNote,
  }));

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <header className="mb-5 flex items-start justify-between gap-3">
        <div>
          <Link href="/profile" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft aria-hidden className="size-4" />
            Profile
          </Link>
          <h1 className="text-xl font-bold text-foreground">My listings</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Manage what you&apos;re selling
          </p>
        </div>
        <Button render={<Link href="/sell" />}>
          <Plus data-icon="inline-start" aria-hidden />
          Sell
        </Button>
      </header>

      <ListingsTabs listings={listings} />
    </div>
  );
}
