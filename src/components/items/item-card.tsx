"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { useFavorite } from "@/components/items/use-favorite";
import { ShareButton } from "@/components/items/share-button";
import { formatPrice, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

export type ItemCondition = "NEW" | "LIKE_NEW" | "GOOD" | "FAIR";
export type ItemStatus = "ACTIVE" | "AVAILABLE" | "RESERVED" | "SOLD";

export type ItemCardProps = {
  id: string;
  title: string;
  /** Price in paise */
  price: number;
  imageUrl: string;
  condition: ItemCondition;
  createdAt: Date | string;
  status: ItemStatus;
  /** Number of users who favorited this item (shown when > 0). */
  favoriteCount?: number;
  /**
   * Authoritative "viewer has favorited this" when the server knows it
   * (e.g. the /favorites grid). Leave undefined in viewer-agnostic grids —
   * the favorite store hydrates from /api/me/favorites.
   */
  favorited?: boolean;
  /** next/image sizes attribute override for non-grid contexts. */
  sizes?: string;
  /** Prioritize image loading for above-the-fold cards. */
  priority?: boolean;
  className?: string;
};

const conditionLabels: Record<ItemCondition, string> = {
  NEW: "New",
  LIKE_NEW: "Like new",
  GOOD: "Good",
  FAIR: "Fair",
};

const conditionStyles: Record<ItemCondition, string> = {
  NEW: "bg-primary text-primary-foreground",
  LIKE_NEW: "bg-accent text-accent-foreground",
  GOOD: "bg-secondary text-secondary-foreground",
  FAIR: "border-border bg-card text-muted-foreground",
};

export function ItemCard({
  id,
  title,
  price,
  imageUrl,
  condition,
  createdAt,
  status,
  favoriteCount = 0,
  favorited,
  sizes = "(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw",
  priority = false,
  className,
}: ItemCardProps) {
  const favorite = useFavorite(id, {
    initialCount: favoriteCount,
    initialFavorited: favorited,
  });
  const sold = status === "SOLD";
  const reserved = status === "RESERVED";

  return (
    <article
      className={cn(
        "group relative overflow-hidden rounded-xl border border-border/70 bg-card shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-within:shadow-md",
        className
      )}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <Image
          src={imageUrl}
          alt={title}
          fill
          sizes={sizes}
          priority={priority}
          className={cn(
            "object-cover transition-transform duration-300 group-hover:scale-[1.03]",
            sold && "opacity-60 saturate-50"
          )}
        />

        {sold && (
          <div className="absolute inset-0 flex items-center justify-center bg-foreground/30">
            <span className="-rotate-6 rounded-md bg-foreground px-4 py-1 text-sm font-bold tracking-[0.2em] text-background uppercase shadow-lg">
              Sold
            </span>
          </div>
        )}

        {reserved && (
          <span className="absolute top-2 left-2 rounded-full bg-highlight/95 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-highlight-foreground shadow-sm backdrop-blur-sm">
            Reserved
          </span>
        )}

        <button
          type="button"
          aria-label={
            favorite.favorited ? "Remove from favorites" : "Save to favorites"
          }
          aria-pressed={favorite.favorited}
          onClick={(event) => {
            event.preventDefault();
            void favorite.toggle();
          }}
          className="absolute top-2 right-2 z-10 flex size-8 items-center justify-center rounded-full bg-background/80 text-foreground shadow-sm backdrop-blur transition-all outline-none hover:scale-110 hover:bg-background focus-visible:ring-3 focus-visible:ring-ring/60 active:scale-95"
        >
          <Heart
            aria-hidden
            className={cn(
              "size-4 transition-colors",
              favorite.favorited
                ? "fill-destructive text-destructive"
                : "text-foreground"
            )}
          />
        </button>

        {/* Share — stacked under the heart so the top-left Reserved badge and
            the top-right heart stay clear. */}
        <ShareButton
          url={`/items/${id}`}
          title={title}
          itemId={id}
          className="absolute top-11 right-2"
        />
      </div>

      <div className="space-y-1 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-base font-bold tabular-nums">
            {formatPrice(price)}
          </p>
          <Badge
            className={cn("border", conditionStyles[condition])}
            variant="outline"
          >
            {conditionLabels[condition]}
          </Badge>
        </div>

        <h3 className="truncate text-sm font-medium text-foreground">
          <Link
            href={`/items/${id}`}
            className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/60"
          >
            {title}
          </Link>
        </h3>

        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span suppressHydrationWarning>{timeAgo(createdAt)}</span>
          {favorite.count > 0 && (
            <span
              className="flex items-center gap-1 tabular-nums"
              aria-label={`${favorite.count} ${favorite.count === 1 ? "person" : "people"} saved this`}
            >
              <Heart aria-hidden className="size-3" />
              {favorite.count}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
