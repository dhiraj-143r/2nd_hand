import { Skeleton } from "@/components/ui/skeleton";

/**
 * Profile page skeleton — avatar, name, stats, and listing grid shimmer.
 */
export default function ProfileLoading() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 md:px-6 md:py-12">
      {/* Profile header */}
      <div className="flex flex-col items-center gap-4 text-center">
        <Skeleton className="size-20 rounded-full md:size-24" />
        <div className="space-y-2">
          <Skeleton className="mx-auto h-7 w-40 rounded" />
          <Skeleton className="mx-auto h-4 w-56 rounded" />
        </div>
      </div>

      {/* Stats row */}
      <div className="mt-6 flex justify-center gap-8">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex flex-col items-center gap-1">
            <Skeleton className="h-6 w-8 rounded" />
            <Skeleton className="h-3 w-14 rounded" />
          </div>
        ))}
      </div>

      {/* Action buttons */}
      <div className="mt-6 flex justify-center gap-3">
        <Skeleton className="h-10 w-28 rounded-lg" />
        <Skeleton className="h-10 w-28 rounded-lg" />
      </div>

      {/* Listings section */}
      <div className="mt-10 space-y-4">
        <Skeleton className="h-6 w-32 rounded" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-xs"
            >
              <Skeleton className="aspect-[4/3] w-full" />
              <div className="space-y-2 p-3">
                <Skeleton className="h-5 w-16 rounded" />
                <Skeleton className="h-4 w-full rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
