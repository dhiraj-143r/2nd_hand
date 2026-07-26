import { Skeleton } from "@/components/ui/skeleton";

/**
 * Homepage skeleton — shown while the server-rendered page loads.
 * Mirrors the layout: Hero → Categories → Deal → Item Grid.
 */
export default function HomeLoading() {
  return (
    <div className="animate-in fade-in duration-300">
      {/* Hero skeleton */}
      <section className="relative overflow-hidden border-b border-border/60">
        <div className="mx-auto flex max-w-6xl flex-col items-center px-4 py-12 text-center md:py-20">
          <Skeleton className="mb-4 h-10 w-72 rounded-lg md:h-12 md:w-96" />
          <Skeleton className="mb-3 h-5 w-80 rounded md:w-[28rem]" />
          <Skeleton className="mb-6 h-5 w-60 rounded" />
          <div className="flex gap-3">
            <Skeleton className="h-10 w-28 rounded-full" />
            <Skeleton className="h-10 w-28 rounded-full" />
          </div>
        </div>
      </section>

      {/* Category chips skeleton */}
      <section className="mx-auto w-full max-w-6xl px-4 pt-6 md:px-6 md:pt-8">
        <div className="flex gap-2.5 overflow-hidden">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton
              key={i}
              className="h-9 shrink-0 rounded-full"
              style={{ width: `${80 + Math.random() * 40}px` }}
            />
          ))}
        </div>
      </section>

      {/* Deal of Day skeleton */}
      <section className="mx-auto w-full max-w-6xl px-4 py-6 md:px-6">
        <Skeleton className="h-40 w-full rounded-2xl md:h-48" />
      </section>

      {/* Items grid skeleton */}
      <section className="mx-auto w-full max-w-6xl px-4 py-10 md:px-6 md:py-14">
        <div className="mb-5 flex items-end justify-between gap-4 md:mb-7">
          <div>
            <Skeleton className="mb-2 h-7 w-48 rounded" />
            <Skeleton className="h-4 w-56 rounded" />
          </div>
          <Skeleton className="h-9 w-20 rounded-md" />
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 md:gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-xs"
            >
              {/* Image placeholder */}
              <Skeleton className="aspect-[4/3] w-full" />
              {/* Content */}
              <div className="space-y-2 p-3">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-5 w-16 rounded" />
                  <Skeleton className="h-5 w-14 rounded-full" />
                </div>
                <Skeleton className="h-4 w-full rounded" />
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3 w-16 rounded" />
                  <Skeleton className="h-3 w-10 rounded" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
