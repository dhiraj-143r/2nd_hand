"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SummaryCard } from "@/components/items/summary-card";
import { loadMoreItems } from "@/app/browse/actions";
import type { ItemSummary } from "@/lib/items-query";

type LoadMoreProps = {
  /** Canonical query string for the current filters (no leading "?"). */
  queryString: string;
  initialCursor: string;
};

/**
 * Cursor-based "Load more". The first page is server-rendered; this appends
 * subsequent pages fetched via a server action into the same grid flow.
 */
export function LoadMore({ queryString, initialCursor }: LoadMoreProps) {
  const [items, setItems] = useState<ItemSummary[]>([]);
  const [cursor, setCursor] = useState<string | null>(initialCursor);
  const [error, setError] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleLoadMore = () => {
    if (!cursor) return;
    setError(false);
    startTransition(async () => {
      try {
        const result = await loadMoreItems(queryString, cursor);
        setItems((prev) => [...prev, ...result.items]);
        setCursor(result.nextCursor);
      } catch {
        setError(true);
      }
    });
  };

  return (
    <>
      {items.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {items.map((item) => (
            <SummaryCard key={item.id} item={item} />
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 text-center text-sm text-destructive">
          Couldn’t load more items. Please try again.
        </p>
      )}

      {cursor && (
        <div className="mt-6 flex justify-center">
          <Button
            variant="outline"
            size="lg"
            onClick={handleLoadMore}
            disabled={isPending}
            className="min-w-40 rounded-full"
          >
            {isPending && (
              <Loader2 aria-hidden data-icon="inline-start" className="animate-spin" />
            )}
            {isPending ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}
    </>
  );
}
