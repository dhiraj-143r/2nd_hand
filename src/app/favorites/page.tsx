import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Heart, ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SummaryCard } from "@/components/items/summary-card";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import type { ItemSummary } from "@/lib/items-query";

export const metadata: Metadata = {
  title: "Favorites",
  description: "Items you've saved on FARZii.",
};

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
      <div className="relative">
        <div
          aria-hidden
          className="absolute -inset-3 rounded-full bg-primary/10 blur-md"
        />
        <div className="relative flex size-16 items-center justify-center rounded-full border border-primary/20 bg-accent">
          <Heart aria-hidden className="size-8 text-primary" />
        </div>
      </div>
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Nothing saved yet</h2>
        <p className="max-w-sm text-sm text-muted-foreground">
          Tap the heart on any listing to keep it here — handy for comparing
          prices before you message a seller.
        </p>
      </div>
      <Button render={<Link href="/browse" />}>Browse items</Button>
    </div>
  );
}

export default async function FavoritesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/favorites");

  const favorites = await db.favorite.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: {
      item: {
        select: {
          id: true,
          title: true,
          price: true,
          condition: true,
          status: true,
          category: true,
          createdAt: true,
          images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
          _count: { select: { favorites: true } },
        },
      },
    },
  });

  // HIDDEN items stay saved but must not surface (moderation takedown).
  const items: ItemSummary[] = favorites
    .map(({ item }) => item)
    .filter((item) => item.status !== "HIDDEN")
    .map((item) => ({
      id: item.id,
      title: item.title,
      price: item.price,
      condition: item.condition,
      status: item.status,
      category: item.category,
      createdAt: item.createdAt,
      coverUrl: item.images[0]?.url ?? null,
      favoriteCount: item._count.favorites,
    }));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-6 md:py-8">
      <header className="mb-5">
        <Link href="/profile" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft aria-hidden className="size-4" />
          Profile
        </Link>
        <h1 className="text-xl font-bold tracking-tight md:text-2xl">
          Favorites
        </h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {items.length === 0
            ? "Items you save show up here"
            : `${items.length} saved ${items.length === 1 ? "item" : "items"}`}
        </p>
      </header>

      {items.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {items.map((item, index) => (
            <SummaryCard
              key={item.id}
              item={item}
              favorited
              priority={index < 4}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 300px"
            />
          ))}
        </div>
      )}
    </div>
  );
}
