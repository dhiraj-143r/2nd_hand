"use client";

import { useId } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpDown } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import type { ItemSort } from "@/lib/items-query";
import {
  browseHref,
  SORT_OPTIONS,
  type BrowseState,
} from "@/components/browse/constants";

/** Sort dropdown — writes ?sort= to the URL like every other filter. */
export function SortSelect({ state }: { state: BrowseState }) {
  const router = useRouter();
  const labelId = useId();

  return (
    <div className="flex items-center gap-2">
      <Label id={labelId} className="sr-only">
        Sort items
      </Label>
      <Select
        items={SORT_OPTIONS}
        value={state.sort}
        onValueChange={(value) =>
          router.push(browseHref({ ...state, sort: value as ItemSort }))
        }
      >
        <SelectTrigger
          aria-labelledby={labelId}
          className="h-9 rounded-full bg-card"
        >
          <ArrowUpDown aria-hidden className="size-3.5 text-muted-foreground" />
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          {SORT_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
