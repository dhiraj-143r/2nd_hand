import { ItemCardSkeleton } from "@/components/items/item-card-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Favorites page skeleton — header + item grid shimmer.
 */
export default function FavoritesLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-6 md:py-10">
      <div className="mb-6 space-y-2">
        <Skeleton className="h-8 w-36 rounded" />
        <Skeleton className="h-4 w-52 rounded" />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 md:gap-5">
        {Array.from({ length: 8 }).map((_, i) => (
          <ItemCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
