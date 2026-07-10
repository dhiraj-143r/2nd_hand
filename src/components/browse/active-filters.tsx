import Link from "next/link";
import { X } from "lucide-react";

import {
  browseHref,
  categoryBySlug,
  CONDITION_LABELS,
  type BrowseState,
} from "@/components/browse/constants";

function formatPriceChip(min?: number, max?: number): string {
  if (min != null && max != null) return `₹${min}–₹${max}`;
  if (min != null) return `₹${min}+`;
  return `Under ₹${max}`;
}

function FilterChip({ label, href }: { label: string; href: string }) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 py-1 pr-1.5 pl-3 text-xs font-medium text-primary transition-colors outline-none hover:bg-primary/15 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {label}
      <span
        aria-hidden
        className="flex size-4 items-center justify-center rounded-full transition-colors group-hover:bg-primary/20"
      >
        <X className="size-3" />
      </span>
      <span className="sr-only">— remove filter</span>
    </Link>
  );
}

/**
 * Server-rendered removable filter chips. Each chip is a plain link to the
 * URL with that filter removed — zero client JS, back-button friendly.
 */
export function ActiveFilters({ state }: { state: BrowseState }) {
  const chips: Array<{ key: string; label: string; href: string }> = [];

  if (state.q) {
    chips.push({
      key: "q",
      label: `“${state.q}”`,
      href: browseHref({ ...state, q: undefined }),
    });
  }

  const category = categoryBySlug(state.category);
  if (category) {
    chips.push({
      key: "category",
      label: category.label,
      href: browseHref({ ...state, category: undefined }),
    });
  }

  if (state.min != null || state.max != null) {
    chips.push({
      key: "price",
      label: formatPriceChip(state.min, state.max),
      href: browseHref({ ...state, min: undefined, max: undefined }),
    });
  }

  for (const condition of state.conditions) {
    chips.push({
      key: `condition-${condition}`,
      label: CONDITION_LABELS[condition],
      href: browseHref({
        ...state,
        conditions: state.conditions.filter((c) => c !== condition),
      }),
    });
  }

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
      {chips.map((chip) => (
        <FilterChip key={chip.key} label={chip.label} href={chip.href} />
      ))}
      <Link
        href="/browse"
        className="rounded-full px-2 py-1 text-xs font-medium text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        Clear all
      </Link>
    </div>
  );
}
