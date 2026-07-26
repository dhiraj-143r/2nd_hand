import { Skeleton } from "@/components/ui/skeleton";

/**
 * Chats page skeleton — conversation list with avatar + preview shimmer.
 */
export default function ChatsLoading() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 md:px-6">
      <Skeleton className="mb-6 h-8 w-28 rounded" />

      <div className="space-y-1">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-3 rounded-xl p-3"
          >
            {/* Avatar */}
            <Skeleton className="size-12 shrink-0 rounded-full" />
            {/* Name + preview */}
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-4 w-28 rounded" />
                <Skeleton className="h-3 w-10 rounded" />
              </div>
              <Skeleton className="h-3.5 w-4/5 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
