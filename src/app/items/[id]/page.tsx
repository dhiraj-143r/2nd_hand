import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BadgeCheck,
  MessageCircle,
  PencilLine,
  Tag,
  Crown,
} from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { FavoriteButton } from "@/components/items/favorite-button";
import { ItemGallery } from "@/components/items/item-gallery";
import { ReportButton } from "@/components/items/report-button";
import { AdminDeleteButton } from "@/components/items/admin-delete-button";
import { ShareButton } from "@/components/items/share-button";
import { SummaryCard } from "@/components/items/summary-card";
import {
  CATEGORIES,
  CONDITION_LABELS,
} from "@/components/browse/constants";
import { getCurrentUser, isAdmin } from "@/lib/auth/session";
import { getGuestCampusId } from "@/lib/auth/guest";
import { resolveVisibleCampusIds } from "@/lib/campus";
import { db } from "@/lib/db";
import { formatPrice, timeAgo } from "@/lib/format";
import {
  getItemDetail,
  getRelatedItems,
  type ItemDetail,
} from "@/lib/items-query";

type ItemPageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({
  params,
}: ItemPageProps): Promise<Metadata> {
  const { id } = await params;
  const item = await getItemDetail(id);
  // Resolving 404s here (before streaming starts) yields a real 404 status
  // instead of a streamed 200 + not-found body.
  if (!item) notFound();

  const description = `${formatPrice(item.price)} · ${
    CONDITION_LABELS[item.condition]
  } · ${item.description.slice(0, 140)}`;
  const cover = item.images[0]?.url;

  return {
    title: item.title,
    description,
    openGraph: {
      title: `${item.title} · FARZii`,
      description,
      type: "website",
      ...(cover ? { images: [{ url: cover, width: 800, height: 600 }] } : {}),
    },
  };
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function memberSince(date: Date): string {
  return date.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

function SellerCard({ item }: { item: ItemDetail }) {
  const { seller } = item;
  return (
    <Link
      href={`/users/${seller.id}`}
      className={`flex items-center gap-3 rounded-xl border p-3.5 shadow-xs transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
        seller.campusRoleTitle 
          ? "border-amber-500/30 bg-gradient-to-br from-zinc-900 to-zinc-950 hover:from-zinc-900 hover:to-black" 
          : "border-border/70 bg-card hover:border-primary/40 hover:bg-accent/40"
      }`}
    >
      <Avatar size="lg" className={seller.campusRoleTitle ? "ring-2 ring-amber-500/50" : ""}>
        {seller.avatarUrl ? (
          <AvatarImage src={seller.avatarUrl} alt="" />
        ) : null}
        <AvatarFallback className="bg-primary/10 font-semibold text-primary">
          {initials(seller.name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className={`flex items-center gap-1 text-sm font-semibold ${seller.campusRoleTitle ? "text-amber-50" : ""}`}>
          <span className="truncate">{seller.name}</span>
          {seller.campusRoleTitle ? (
             <Crown className="size-4 shrink-0 text-amber-500" />
          ) : seller.emailVerified ? (
            <BadgeCheck
              aria-label={`Verified ${seller.campus?.name || seller.university} student`}
              className="size-4 shrink-0 text-primary"
            />
          ) : null}
        </p>
        
        {seller.campusRoleTitle ? (
          <p className="text-xs font-bold tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-yellow-600 uppercase mt-0.5">
            {seller.campusRoleTitle}
          </p>
        ) : seller.emailVerified ? (
          <p className="text-xs font-medium text-primary">
            {seller.campus?.name || seller.university} student
          </p>
        ) : null}
        
        <p className={`truncate text-xs mt-0.5 ${seller.campusRoleTitle ? "text-amber-200/60" : "text-muted-foreground"}`}>
          {seller.hostel ? `${seller.hostel} · ` : ""}
          Member since {memberSince(seller.createdAt)}
        </p>
      </div>
    </Link>
  );
}

function PrimaryCta({
  item,
  isOwner,
}: {
  item: ItemDetail;
  isOwner: boolean;
}) {
  if (isOwner) {
    return (
      <Button
        size="lg"
        className="h-11 w-full text-base"
        render={<Link href={`/sell/${item.id}/edit`} />}
      >
        <PencilLine aria-hidden data-icon="inline-start" />
        Edit listing
      </Button>
    );
  }
  if (item.status === "SOLD") {
    return (
      <Button size="lg" className="h-11 w-full text-base" disabled>
        This item has been sold
      </Button>
    );
  }
  return (
    <Button
      size="lg"
      className="h-11 w-full text-base"
      render={<Link href={`/chats/new?item=${item.id}`} />}
    >
      <MessageCircle aria-hidden data-icon="inline-start" />
      Chat with seller
    </Button>
  );
}

export default async function ItemPage({ params }: ItemPageProps) {
  const { id } = await params;
  const [item, viewer] = await Promise.all([getItemDetail(id), getCurrentUser()]);
  if (!item) notFound();

  // Related items respect the viewer's campus scope (guests use their cookie).
  const viewerCampusIds = await resolveVisibleCampusIds(
    viewer?.campusId ?? (await getGuestCampusId())
  );

  const [related, viewerFavorite] = await Promise.all([
    getRelatedItems(item.id, item.category, 4, viewerCampusIds),
    viewer
      ? db.favorite.findUnique({
          where: { userId_itemId: { userId: viewer.id, itemId: item.id } },
          select: { userId: true },
        })
      : null,
  ]);
  const isOwner = viewer?.id === item.sellerId;
  const viewerIsAdmin = isAdmin(viewer);
  const initialFavorited = Boolean(viewerFavorite);
  const sold = item.status === "SOLD";
  const reserved = item.status === "RESERVED";
  const categoryMeta = CATEGORIES.find((c) => c.value === item.category);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 pb-24 md:px-6 md:py-8 md:pb-8">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        {/* Gallery — video (if any) shows first, then photos */}
        <div>
          <ItemGallery
            images={item.images}
            title={item.title}
            sold={sold}
            videoUrl={item.videoUrl}
          />
        </div>

        {/* Summary / CTA column */}
        <div className="space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">
                <BadgeCheck aria-hidden />
                {CONDITION_LABELS[item.condition]}
              </Badge>
              {categoryMeta && (
                <Badge
                  variant="outline"
                  render={
                    <Link href={`/browse?category=${categoryMeta.slug}`} />
                  }
                >
                  <Tag aria-hidden />
                  {categoryMeta.label}
                </Badge>
              )}
              {reserved && (
                <Badge className="bg-highlight text-highlight-foreground">
                  Reserved
                </Badge>
              )}
              {sold && (
                <Badge className="bg-foreground text-background">Sold</Badge>
              )}
            </div>

            <div className="flex items-start justify-between gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-balance md:text-3xl">
                {item.title}
              </h1>
              <ShareButton
                variant="labeled"
                url={`/items/${item.id}`}
                title={item.title}
                itemId={item.id}
                className="mt-0.5 shrink-0"
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="text-3xl font-extrabold tracking-tight tabular-nums text-primary">
                {formatPrice(item.price)}
              </p>
              <p
                suppressHydrationWarning
                className="text-sm text-muted-foreground"
              >
                Listed {timeAgo(item.createdAt)}
              </p>
            </div>
          </div>

          {/* Desktop CTA card */}
          <div className="hidden space-y-3 rounded-xl border border-border/70 bg-card p-4 shadow-xs md:block">
            <div className="flex gap-2">
              <div className="flex-1">
                <PrimaryCta item={item} isOwner={isOwner} />
              </div>
              <FavoriteButton
                itemId={item.id}
                count={item._count.favorites}
                initialFavorited={initialFavorited}
                ownItem={isOwner}
                className="h-11"
              />
            </div>
            <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <BadgeCheck aria-hidden className="size-3.5 text-primary" />
              Every seller here is a verified {item.seller.campus?.name || item.seller.university} student
            </p>
            {sold && related.length > 0 && (
              <p className="text-center text-sm text-muted-foreground">
                Missed it?{" "}
                <a
                  href="#related"
                  className="font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  See similar items below
                </a>
              </p>
            )}
          </div>

          <SellerCard item={item} />

          <Separator />

          <section aria-labelledby="description-heading" className="space-y-2">
            <h2 id="description-heading" className="text-sm font-semibold">
              Description
            </h2>
            <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
              {item.description}
            </p>
          </section>

          {!isOwner && (
            <div className="flex justify-start">
              <ReportButton itemId={item.id} />
            </div>
          )}

          {viewerIsAdmin && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3">
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Admin controls
              </p>
              <AdminDeleteButton itemId={item.id} />
            </div>
          )}
        </div>
      </div>

      {/* More like this */}
      {related.length > 0 && (
        <section
          id="related"
          aria-labelledby="related-heading"
          className={
            sold
              ? "mt-10 scroll-mt-24 rounded-2xl border border-primary/20 bg-accent/40 p-4 md:mt-14 md:p-6"
              : "mt-10 scroll-mt-24 md:mt-14"
          }
        >
          <div className="mb-4 flex items-end justify-between gap-4">
            <h2
              id="related-heading"
              className="text-lg font-bold tracking-tight md:text-xl"
            >
              {sold ? "This one's gone — more like it" : "More like this"}
            </h2>
            {categoryMeta && (
              <Button
                variant="ghost"
                render={<Link href={`/browse?category=${categoryMeta.slug}`} />}
              >
                View all
              </Button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {related.map((relatedItem) => (
              <SummaryCard
                key={relatedItem.id}
                item={relatedItem}
                sizes="(max-width: 1024px) 50vw, 280px"
              />
            ))}
          </div>
        </section>
      )}

      {/* Mobile sticky CTA bar — sits above the bottom nav */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-border/70 bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/85 md:hidden">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <div className="min-w-0">
            <p className="text-lg font-extrabold tracking-tight tabular-nums text-primary">
              {formatPrice(item.price)}
            </p>
          </div>
          <div className="flex flex-1 items-center justify-end gap-2">
            <FavoriteButton
              itemId={item.id}
              count={item._count.favorites}
              initialFavorited={initialFavorited}
              ownItem={isOwner}
            />
            <div className="max-w-56 flex-1">
              <PrimaryCta item={item} isOwner={isOwner} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
