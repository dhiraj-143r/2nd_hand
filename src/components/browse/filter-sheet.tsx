"use client";

import { SlidersHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { FiltersPanel } from "@/components/browse/filters-panel";
import {
  activeFilterCount,
  type BrowseState,
} from "@/components/browse/constants";
import type { PublicCampus } from "@/lib/campus";

/**
 * Mobile filters: a bottom sheet wrapping the same FiltersPanel used in the
 * desktop sidebar. Filters apply instantly (URL navigation) — the footer
 * button just closes the sheet.
 */
export function FilterSheet({ state, adminCampuses }: { state: BrowseState; adminCampuses?: PublicCampus[] }) {
  const count = activeFilterCount(state);

  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button variant="outline" className="h-9 shrink-0 rounded-full" />
        }
      >
        <SlidersHorizontal aria-hidden data-icon="inline-start" />
        Filters
        {count > 0 && (
          <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[0.6875rem] font-semibold text-primary-foreground tabular-nums">
            {count}
          </span>
        )}
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="max-h-[85dvh] rounded-t-2xl pb-[env(safe-area-inset-bottom)]"
      >
        <SheetHeader>
          <SheetTitle>Filters</SheetTitle>
          <SheetDescription>
            Narrow down what campus has on offer.
          </SheetDescription>
        </SheetHeader>
        <div className="overflow-y-auto px-4">
          <FiltersPanel state={state} adminCampuses={adminCampuses} />
        </div>
        <SheetFooter>
          <SheetClose render={<Button size="lg" className="w-full" />}>
            Show results
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
