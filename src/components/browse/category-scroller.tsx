import Link from "next/link";

import { cn } from "@/lib/utils";
import {
  browseHref,
  CATEGORIES,
  type BrowseState,
} from "@/components/browse/constants";

/**
 * Mobile horizontal category chip scroller. Server-rendered links — tapping
 * a chip toggles ?category= in the URL.
 */
export function CategoryScroller({ state }: { state: BrowseState }) {
  return (
    <nav
      aria-label="Filter by category"
      className="scrollbar-none -mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1"
    >
      <Link
        href={browseHref({ ...state, category: undefined })}
        aria-current={!state.category ? "true" : undefined}
        className={cn(
          "shrink-0 snap-start rounded-full border px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          !state.category
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border bg-card hover:bg-accent hover:text-accent-foreground"
        )}
      >
        All
      </Link>
      {CATEGORIES.map((category) => {
        const Icon = category.icon;
        const active = state.category === category.slug;
        return (
          <Link
            key={category.slug}
            href={browseHref({
              ...state,
              category: active ? undefined : category.slug,
            })}
            aria-current={active ? "true" : undefined}
            className={cn(
              "flex shrink-0 snap-start items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:bg-accent hover:text-accent-foreground"
            )}
          >
            <Icon
              aria-hidden
              className={cn("size-3.5", !active && "text-primary")}
            />
            {category.label}
          </Link>
        );
      })}
    </nav>
  );
}
