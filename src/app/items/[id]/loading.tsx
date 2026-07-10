import { Skeleton } from "@/components/ui/skeleton";
import { ItemCardSkeleton } from "@/components/items/item-card-skeleton";

export default function ItemLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 pb-24 md:px-6 md:py-8 md:pb-8">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-3">
          <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
          <div className="hidden gap-2 md:flex">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[4/3] w-20 rounded-lg" />
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <div className="space-y-3">
            <div className="flex gap-2">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-5 w-24 rounded-full" />
            </div>
            <Skeleton className="h-8 w-4/5" />
            <Skeleton className="h-9 w-32" />
          </div>
          <Skeleton className="hidden h-20 w-full rounded-xl md:block" />
          <Skeleton className="h-[4.5rem] w-full rounded-xl" />
          <div className="space-y-2 pt-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      </div>

      <div className="mt-10 md:mt-14">
        <Skeleton className="mb-4 h-6 w-40" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <ItemCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
