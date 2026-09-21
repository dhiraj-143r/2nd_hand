import type { Metadata } from "next";
import Link from "next/link";
import { PackageSearch } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SummaryCard } from "@/components/items/summary-card";
import { ActiveFilters } from "@/components/browse/active-filters";
import { CategoryScroller } from "@/components/browse/category-scroller";
import { FilterSheet } from "@/components/browse/filter-sheet";
import { FiltersPanel } from "@/components/browse/filters-panel";
import { LoadMore } from "@/components/browse/load-more";
import { SearchForm } from "@/components/browse/search-form";
import { SortSelect } from "@/components/browse/sort-select";
import {
  browseQueryString,
  categoryBySlug,
  parseBrowseState,
  searchArgsFromState,
} from "@/components/browse/constants";
import { countItems, searchItems } from "@/lib/items-query";
import { getCurrentUser, isAdmin } from "@/lib/auth/session";
import { getGuestCampusId } from "@/lib/auth/guest";
import { listActiveCampuses, resolveVisibleCampusIds } from "@/lib/campus";
import { BulletinFeed } from "@/components/marketing/bulletin-feed";

export const metadata: Metadata = {
  title: "Browse",
  description:
    "Browse second-hand campus essentials — books, cycles, electronics, furniture and more from students on your campus.",
};

/**
 * Every browse request is personalized (campus-scoped, filtered, sorted) — we
 * must NEVER serve a cached page from one campus to another campus's students.
 */
export const dynamic = "force-dynamic";

type BrowsePageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
      <div className="relative">
        <div
          aria-hidden
          className="absolute -inset-3 rounded-full bg-primary/10 blur-md"
        />
        <div className="relative flex size-16 items-center justify-center rounded-full border border-primary/20 bg-accent">
          <PackageSearch aria-hidden className="size-8 text-primary" />
        </div>
      </div>
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">No items match</h2>
        <p className="max-w-sm text-sm text-muted-foreground">
          Try a different search, widen the price range, or clear your filters —
          new items land every day.
        </p>
      </div>
      <Button variant="outline" render={<Link href="/browse" />}>
        Clear all filters
      </Button>
    </div>
  );
}

export default async function BrowsePage({ searchParams }: BrowsePageProps) {
  const raw = await searchParams;
  const state = parseBrowseState(raw);
  const focusSearch =
    (Array.isArray(raw.focus) ? raw.focus[0] : raw.focus) === "search";

  const viewer = await getCurrentUser();
  const isViewerAdmin = isAdmin(viewer);

  let viewerCampusIds = await resolveVisibleCampusIds(
    viewer?.campusId ?? (await getGuestCampusId())
  );
  if (isViewerAdmin) {
    if (state.campus === "all") {
      viewerCampusIds = null;
    } else if (state.campus) {
      viewerCampusIds = [state.campus];
    } else {
      viewerCampusIds = null; // Default to all if admin
    }
  }

  const adminCampuses = isViewerAdmin ? await listActiveCampuses() : [];

  const args = { ...searchArgsFromState(state), viewerCampusIds };

  const [{ items, nextCursor }, total] = await Promise.all([
    searchItems(args),
    countItems(args),
  ]);

  const queryString = browseQueryString(state).replace(/^\?/, "");
  const categoryLabel = categoryBySlug(state.category)?.label;
  const heading = state.q
    ? `Results for “${state.q}”`
    : (categoryLabel ?? "Browse all items");

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-6 md:py-8">
      {/* Mobile search — the navbar search icon routes here with ?focus=search */}
      <div className="mb-4 md:hidden">
        <SearchForm defaultValue={state.q} focusOnMount={focusSearch} />
      </div>

      {/* Mobile category chips */}
      <div className="mb-4 md:hidden">
        <CategoryScroller state={state} />
      </div>

      <div className="flex gap-8">
        {/* Desktop sidebar filters */}
        <aside
          aria-label="Filters"
          className="hidden w-60 shrink-0 md:block lg:w-64"
        >
          <div className="sticky top-20 max-h-[calc(100dvh-6rem)] space-y-6 overflow-y-auto pb-8">
            <h2 className="text-sm font-semibold">Filters</h2>
            <FiltersPanel state={state} adminCampuses={adminCampuses} />
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {/* Bulletin announcements — only for logged-in users */}
          {viewer && <BulletinFeed campusId={viewer.campusId} />}

          {/* Toolbar: heading + count + (mobile filters) + sort */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight md:text-2xl">
                {heading}
              </h1>
              <p className="mt-0.5 text-sm text-muted-foreground" aria-live="polite">
                {total} {total === 1 ? "item" : "items"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="md:hidden">
                <FilterSheet state={state} adminCampuses={adminCampuses} />
              </div>
              <SortSelect state={state} />
            </div>
          </div>

          {/* Active filter chips */}
          <div className="mb-4 empty:hidden">
            <ActiveFilters state={state} />
          </div>

          {items.length === 0 ? (
            <EmptyState />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                {items.map((item, index) => (
                  <SummaryCard
                    key={item.id}
                    item={item}
                    priority={index < 4}
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 300px"
                  />
                ))}
              </div>
              {nextCursor && (
                // Keyed by the filter query string so pagination state resets
                // whenever the filters change.
                <LoadMore
                  key={queryString}
                  queryString={queryString}
                  initialCursor={nextCursor}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
