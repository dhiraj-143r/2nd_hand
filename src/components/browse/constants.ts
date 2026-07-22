/**
 * Client-safe browse metadata and URL-state helpers.
 *
 * The URL is the single source of truth for browse filters — every helper
 * here converts between `?q=…&category=…` search params and typed state.
 * No runtime Prisma imports (types only) so client components can use this.
 */
import {
  Armchair,
  Bike,
  BookOpen,
  CookingPot,
  Dumbbell,
  Package,
  PenLine,
  Shirt,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import type { Category, Condition } from "@prisma/client";
import type { ItemSort, SearchItemsParams } from "@/lib/items-query";

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export interface CategoryMeta {
  value: Category;
  slug: string;
  label: string;
  icon: LucideIcon;
}

export const CATEGORIES: CategoryMeta[] = [
  { value: "BOOKS", slug: "books", label: "Books", icon: BookOpen },
  { value: "ELECTRONICS", slug: "electronics", label: "Electronics", icon: Smartphone },
  { value: "CYCLE", slug: "cycle", label: "Cycle", icon: Bike },
  { value: "FURNITURE", slug: "furniture", label: "Furniture", icon: Armchair },
  { value: "KITCHEN", slug: "kitchen", label: "Kitchen", icon: CookingPot },
  { value: "SPORTS", slug: "sports", label: "Sports", icon: Dumbbell },
  { value: "APPAREL", slug: "apparel", label: "Apparel", icon: Shirt },
  { value: "STATIONERY", slug: "stationery", label: "Stationery", icon: PenLine },
  { value: "OTHER", slug: "other", label: "Other", icon: Package },
];

export function categoryBySlug(slug: string | undefined): CategoryMeta | undefined {
  if (!slug) return undefined;
  const normalized = slug.toLowerCase();
  return CATEGORIES.find((c) => c.slug === normalized);
}

// ---------------------------------------------------------------------------
// Conditions & sorts
// ---------------------------------------------------------------------------

export const CONDITIONS: Array<{ value: Condition; label: string }> = [
  { value: "LIKE_NEW", label: "Like new" },
  { value: "GOOD", label: "Good" },
  { value: "FAIR", label: "Fair" },
];

const CONDITION_VALUES = new Set<string>(CONDITIONS.map((c) => c.value));

export const CONDITION_LABELS: Record<Condition, string> = {
  LIKE_NEW: "Like new",
  GOOD: "Good",
  FAIR: "Fair",
};

export const SORT_OPTIONS: Array<{ value: ItemSort; label: string }> = [
  { value: "newest", label: "Newest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
];

// ---------------------------------------------------------------------------
// Price presets (rupees, matching the URL params)
// ---------------------------------------------------------------------------

export interface PricePreset {
  label: string;
  min?: number;
  max?: number;
}

export const PRICE_PRESETS: PricePreset[] = [
  { label: "Under ₹500", max: 500 },
  { label: "₹500–2000", min: 500, max: 2000 },
  { label: "₹2000+", min: 2000 },
];

// ---------------------------------------------------------------------------
// URL state
// ---------------------------------------------------------------------------

/** Typed mirror of the /browse search params. Prices are in rupees here. */
export interface BrowseState {
  q?: string;
  /** Category slug (lowercase), e.g. "books". */
  category?: string;
  min?: number;
  max?: number;
  conditions: Condition[];
  sort: ItemSort;
  campus?: string;
}

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseRupees(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

/** Parse raw Next.js searchParams into validated browse state. */
export function parseBrowseState(raw: RawParams): BrowseState {
  const q = first(raw.q)?.trim() || undefined;
  const category = categoryBySlug(first(raw.category))?.slug;
  const campus = first(raw.campus);

  let min = parseRupees(first(raw.min));
  let max = parseRupees(first(raw.max));
  if (min != null && max != null && min > max) [min, max] = [max, min];

  const conditions = (first(raw.condition) ?? "")
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter((c): c is Condition => CONDITION_VALUES.has(c));

  const rawSort = first(raw.sort);
  const sort: ItemSort =
    rawSort === "price_asc" || rawSort === "price_desc" ? rawSort : "newest";

  return { q, category, min, max, conditions, sort, campus };
}

/** Build the query string (with leading "?" or "" when empty) for a state. */
export function browseQueryString(state: BrowseState): string {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.category) params.set("category", state.category);
  if (state.min != null) params.set("min", String(state.min));
  if (state.max != null) params.set("max", String(state.max));
  if (state.campus) params.set("campus", state.campus);
  if (state.conditions.length > 0) params.set("condition", state.conditions.join(","));
  if (state.sort !== "newest") params.set("sort", state.sort);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/** URL for /browse with the given state (used by server-rendered chips). */
export function browseHref(state: BrowseState): string {
  return `/browse${browseQueryString(state)}`;
}

/** Convert URL state (rupees) into searchItems arguments (paise). */
export function searchArgsFromState(state: BrowseState): SearchItemsParams {
  return {
    q: state.q,
    category: categoryBySlug(state.category)?.value,
    minPrice: state.min != null ? state.min * 100 : undefined,
    maxPrice: state.max != null ? state.max * 100 : undefined,
    condition: state.conditions.length > 0 ? state.conditions : undefined,
    sort: state.sort,
  };
}

/** Number of active (non-default) filters — powers the "Filters (n)" badge. */
export function activeFilterCount(state: BrowseState): number {
  let count = 0;
  if (state.category) count += 1;
  if (state.campus) count += 1;
  if (state.min != null || state.max != null) count += 1;
  count += state.conditions.length;
  return count;
}
