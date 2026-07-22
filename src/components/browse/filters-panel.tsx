"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Condition } from "@prisma/client";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import {
  browseHref,
  CATEGORIES,
  CONDITIONS,
  PRICE_PRESETS,
  type BrowseState,
} from "@/components/browse/constants";
import type { PublicCampus } from "@/lib/campus";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type FiltersPanelProps = {
  state: BrowseState;
  adminCampuses?: PublicCampus[];
  className?: string;
};

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
      {children}
    </h3>
  );
}

/**
 * Interactive filter controls. Every change navigates via URL search params —
 * the URL is the single source of truth, so filtered views are shareable and
 * back-button friendly.
 */
export function FiltersPanel({ state, adminCampuses, className }: FiltersPanelProps) {
  const router = useRouter();

  // Local drafts only for the price inputs (applied on submit);
  // everything else navigates immediately.
  const [minDraft, setMinDraft] = useState(state.min?.toString() ?? "");
  const [maxDraft, setMaxDraft] = useState(state.max?.toString() ?? "");

  // Re-sync drafts when the URL changes (back button, chip removal, presets)
  // using the render-time "adjust state when props change" pattern.
  const priceKey = `${state.min ?? ""}|${state.max ?? ""}`;
  const [prevPriceKey, setPrevPriceKey] = useState(priceKey);
  if (priceKey !== prevPriceKey) {
    setPrevPriceKey(priceKey);
    setMinDraft(state.min?.toString() ?? "");
    setMaxDraft(state.max?.toString() ?? "");
  }

  const navigate = (next: BrowseState) => router.push(browseHref(next));

  const setCategory = (slug: string | undefined) =>
    navigate({ ...state, category: state.category === slug ? undefined : slug });

  const applyPrice = (min?: number, max?: number) =>
    navigate({ ...state, min, max });

  const submitPriceDrafts = () => {
    const parse = (v: string) => {
      const n = Number.parseInt(v, 10);
      return Number.isFinite(n) && n >= 0 ? n : undefined;
    };
    applyPrice(parse(minDraft), parse(maxDraft));
  };

  const toggleCondition = (value: Condition, checked: boolean) =>
    navigate({
      ...state,
      conditions: checked
        ? [...state.conditions, value]
        : state.conditions.filter((c) => c !== value),
    });

  const priceMatchesPreset = (min?: number, max?: number) =>
    state.min === min && state.max === max;

  return (
    <div className={cn("space-y-6", className)}>
      {/* Category — single select */}
      <section aria-label="Category" className="space-y-3">
        <SectionHeading>Category</SectionHeading>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((category) => {
            const Icon = category.icon;
            const active = state.category === category.slug;
            return (
              <button
                key={category.slug}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(category.slug)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card hover:border-primary/40 hover:bg-accent hover:text-accent-foreground"
                )}
              >
                <Icon
                  aria-hidden
                  className={cn("size-3.5", !active && "text-primary")}
                />
                {category.label}
              </button>
            );
          })}
        </div>
      </section>

      {adminCampuses && adminCampuses.length > 0 && (
        <>
          <Separator />
          <section aria-label="Campus" className="space-y-3">
            <SectionHeading>Campus</SectionHeading>
            <Select
              value={state.campus ?? "all"}
              onValueChange={(value: string | null) => {
                if (value) navigate({ ...state, campus: value === "all" ? undefined : value })
              }}
            >
              <SelectTrigger className="w-full bg-card">
                <SelectValue placeholder="All campuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Campuses</SelectItem>
                {adminCampuses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </section>
        </>
      )}

      <Separator />

      {/* Price */}
      <section aria-label="Price range" className="space-y-3">
        <SectionHeading>Price (₹)</SectionHeading>
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            submitPriceDrafts();
          }}
        >
          <Label htmlFor="filter-price-min" className="sr-only">
            Minimum price in rupees
          </Label>
          <Input
            id="filter-price-min"
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="Min"
            value={minDraft}
            onChange={(e) => setMinDraft(e.target.value)}
            className="h-9"
          />
          <span aria-hidden className="text-muted-foreground">
            –
          </span>
          <Label htmlFor="filter-price-max" className="sr-only">
            Maximum price in rupees
          </Label>
          <Input
            id="filter-price-max"
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="Max"
            value={maxDraft}
            onChange={(e) => setMaxDraft(e.target.value)}
            className="h-9"
          />
          <Button type="submit" variant="outline" size="lg" className="shrink-0">
            Go
          </Button>
        </form>
        <div className="flex flex-wrap gap-2">
          {PRICE_PRESETS.map((preset) => {
            const active = priceMatchesPreset(preset.min, preset.max);
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  active
                    ? applyPrice(undefined, undefined)
                    : applyPrice(preset.min, preset.max)
                }
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card hover:border-primary/40 hover:bg-accent hover:text-accent-foreground"
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </section>

      <Separator />

      {/* Condition */}
      <section aria-label="Condition" className="space-y-3">
        <SectionHeading>Condition</SectionHeading>
        <div className="space-y-2.5">
          {CONDITIONS.map((condition) => {
            const id = `filter-condition-${condition.value}`;
            return (
              <div key={condition.value} className="flex items-center gap-2.5">
                <Checkbox
                  id={id}
                  checked={state.conditions.includes(condition.value)}
                  onCheckedChange={(checked) =>
                    toggleCondition(condition.value, checked === true)
                  }
                />
                <Label htmlFor={id} className="text-sm font-normal">
                  {condition.label}
                </Label>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
