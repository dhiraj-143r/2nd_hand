"use client";

import { Heart } from "lucide-react";

import { useFavorite } from "@/components/items/use-favorite";
import { cn } from "@/lib/utils";

/**
 * Favorite toggle for the item detail page. Optimistic — flips instantly,
 * reconciles to the server's { favorited, count }, rolls back on error.
 * Signed-out clicks bounce to /login?next=<here>.
 *
 * `ownItem` renders a static count (you can't favorite your own listing;
 * the server would reject it with 400 anyway).
 */
export function FavoriteButton({
  itemId,
  count = 0,
  initialFavorited = false,
  ownItem = false,
  className,
}: {
  itemId: string;
  count?: number;
  initialFavorited?: boolean;
  ownItem?: boolean;
  className?: string;
}) {
  const favorite = useFavorite(itemId, {
    initialCount: count,
    initialFavorited,
  });

  if (ownItem) {
    return (
      <span
        title="People who saved your listing"
        className={cn(
          "flex h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-muted-foreground",
          className
        )}
      >
        <Heart aria-hidden className="size-4" />
        <span className="tabular-nums">{favorite.count}</span>
        <span className="sr-only">
          {favorite.count} {favorite.count === 1 ? "person" : "people"} saved
          your listing
        </span>
      </span>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={favorite.favorited}
      onClick={() => void favorite.toggle()}
      className={cn(
        "flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95",
        favorite.favorited
          ? "border-destructive/30 bg-destructive/10 text-destructive"
          : "border-border bg-card text-muted-foreground hover:border-destructive/30 hover:text-destructive",
        className
      )}
    >
      <Heart
        aria-hidden
        className={cn(
          "size-4 transition-transform",
          favorite.favorited && "scale-110 fill-destructive"
        )}
      />
      <span className="tabular-nums">
        {favorite.count > 0 ? favorite.count : favorite.favorited ? "Saved" : "Save"}
      </span>
      <span className="sr-only">
        {favorite.favorited ? "Remove from favorites" : "Save to favorites"}
      </span>
    </button>
  );
}
