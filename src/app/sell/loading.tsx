import { Skeleton } from "@/components/ui/skeleton";

/**
 * Sell page skeleton — form with image upload, fields, and submit button shimmer.
 */
export default function SellLoading() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 md:px-6 md:py-12">
      <div className="mb-8 space-y-2">
        <Skeleton className="h-8 w-48 rounded" />
        <Skeleton className="h-4 w-72 rounded" />
      </div>

      {/* Image upload area */}
      <Skeleton className="mb-6 h-40 w-full rounded-xl" />

      {/* Form fields */}
      <div className="space-y-5">
        {/* Title */}
        <div className="space-y-2">
          <Skeleton className="h-4 w-12 rounded" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>

        {/* Description */}
        <div className="space-y-2">
          <Skeleton className="h-4 w-20 rounded" />
          <Skeleton className="h-24 w-full rounded-lg" />
        </div>

        {/* Price + Category row */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-10 rounded" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-16 rounded" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        </div>

        {/* Condition */}
        <div className="space-y-2">
          <Skeleton className="h-4 w-16 rounded" />
          <div className="flex gap-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-24 rounded-full" />
            ))}
          </div>
        </div>

        {/* Submit */}
        <Skeleton className="h-11 w-full rounded-lg" />
      </div>
    </div>
  );
}
