import { ItemCard } from "@/components/items/item-card";
import type { ItemSummary } from "@/lib/items-query";

type SummaryCardProps = {
  item: ItemSummary;
  /** Viewer-specific favorite state, when the rendering page knows it. */
  favorited?: boolean;
  sizes?: string;
  priority?: boolean;
  className?: string;
};

/**
 * Maps an `ItemSummary` (from the shared query layer) onto ItemCard props.
 * Works in both server and client trees — no directive, no state.
 */
export function SummaryCard({
  item,
  favorited,
  sizes,
  priority,
  className,
}: SummaryCardProps) {
  return (
    <ItemCard
      id={item.id}
      title={item.title}
      price={item.price}
      imageUrl={item.coverUrl ?? `https://picsum.photos/seed/${item.id}/800/600`}
      condition={item.condition}
      createdAt={item.createdAt}
      status={item.status === "ACTIVE" || item.status === "RESERVED" || item.status === "SOLD" ? item.status : "ACTIVE"}
      favoriteCount={item.favoriteCount}
      favorited={favorited}
      sizes={sizes}
      priority={priority}
      className={className}
    />
  );
}
