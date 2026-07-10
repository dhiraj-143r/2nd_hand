"use client";

/**
 * Details step: title with live char count, friendly category select,
 * condition radio cards, price in rupees with live formatted preview,
 * and the description textarea. Pure controlled component — all state
 * lives in the sell form so nothing is lost when steps change.
 */
import * as React from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  CONDITION_OPTIONS,
  PRICE_MAX_RUPEES,
  type CategoryValue,
  type ConditionValue,
} from "@/lib/validators/item";

export interface ItemDetailsState {
  title: string;
  description: string;
  /** Raw input string, digits only — parsed at validation time. */
  price: string;
  category: CategoryValue | "";
  condition: ConditionValue | "";
}

export const EMPTY_DETAILS: ItemDetailsState = {
  title: "",
  description: "",
  price: "",
  category: "",
  condition: "",
};

const CATEGORY_ITEMS = CATEGORIES.map((value) => ({
  value,
  label: CATEGORY_LABELS[value],
}));

interface DetailsStepProps {
  details: ItemDetailsState;
  errors: Record<string, string>;
  onChange: (field: keyof ItemDetailsState, value: string) => void;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs text-destructive">
      {message}
    </p>
  );
}

export function DetailsStep({ details, errors, onChange }: DetailsStepProps) {
  const priceRupees = /^\d+$/.test(details.price) ? Number(details.price) : null;

  return (
    <div className="space-y-5">
      {/* Title */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <Label htmlFor="sell-title">Title</Label>
          <span
            className={cn(
              "text-xs tabular-nums",
              details.title.length > 80 ? "text-destructive" : "text-muted-foreground"
            )}
          >
            {details.title.length}/80
          </span>
        </div>
        <Input
          id="sell-title"
          value={details.title}
          maxLength={100}
          placeholder="e.g. Engineering Mathematics (3rd ed.) — barely used"
          aria-invalid={!!errors.title}
          aria-describedby={errors.title ? "sell-title-error" : undefined}
          onChange={(e) => onChange("title", e.target.value)}
        />
        <FieldError id="sell-title-error" message={errors.title} />
      </div>

      {/* Category */}
      <div className="space-y-1.5">
        <Label htmlFor="sell-category">Category</Label>
        <Select
          items={CATEGORY_ITEMS}
          value={details.category || null}
          onValueChange={(value) => onChange("category", (value as string) ?? "")}
        >
          <SelectTrigger
            id="sell-category"
            className="w-full"
            aria-invalid={!!errors.category}
          >
            <SelectValue placeholder="What kind of item is it?" />
          </SelectTrigger>
          <SelectContent>
            {CATEGORY_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldError id="sell-category-error" message={errors.category} />
      </div>

      {/* Condition */}
      <fieldset className="space-y-1.5">
        <legend className="mb-1.5 text-sm leading-none font-medium select-none">
          Condition
        </legend>
        <RadioGroup
          value={details.condition || null}
          onValueChange={(value) => onChange("condition", (value as string) ?? "")}
          className="gap-2"
          aria-invalid={!!errors.condition}
        >
          {CONDITION_OPTIONS.map((option) => {
            const selected = details.condition === option.value;
            return (
              <label
                key={option.value}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
                  selected
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border hover:border-primary/40"
                )}
              >
                <RadioGroupItem value={option.value} className="mt-0.5" />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium text-foreground">
                    {option.label}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {option.description}
                  </span>
                </span>
              </label>
            );
          })}
        </RadioGroup>
        <FieldError id="sell-condition-error" message={errors.condition} />
      </fieldset>

      {/* Price */}
      <div className="space-y-1.5">
        <Label htmlFor="sell-price">Price</Label>
        <div className="relative">
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm font-medium text-muted-foreground"
          >
            ₹
          </span>
          <Input
            id="sell-price"
            inputMode="numeric"
            autoComplete="off"
            value={details.price}
            placeholder="0"
            aria-invalid={!!errors.priceRupees}
            aria-describedby={
              errors.priceRupees ? "sell-price-error" : "sell-price-preview"
            }
            className="pl-7"
            onChange={(e) => {
              const digits = e.target.value.replace(/[^\d]/g, "").slice(0, 7);
              onChange("price", digits);
            }}
          />
        </div>
        {priceRupees !== null && priceRupees > 0 && priceRupees <= PRICE_MAX_RUPEES ? (
          <p id="sell-price-preview" className="text-xs font-medium text-primary">
            You&apos;ll list at {formatPrice(priceRupees * 100)}
          </p>
        ) : (
          <p id="sell-price-preview" className="text-xs text-muted-foreground">
            Between ₹10 and ₹1,00,000 — whole rupees only
          </p>
        )}
        <FieldError id="sell-price-error" message={errors.priceRupees} />
      </div>

      {/* Description */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <Label htmlFor="sell-description">Description</Label>
          <span
            className={cn(
              "text-xs tabular-nums",
              details.description.length > 2000
                ? "text-destructive"
                : "text-muted-foreground"
            )}
          >
            {details.description.length}/2000
          </span>
        </div>
        <Textarea
          id="sell-description"
          value={details.description}
          rows={5}
          maxLength={2200}
          placeholder="Condition details, how long you've used it, why you're selling, pickup spot on campus…"
          aria-invalid={!!errors.description}
          aria-describedby={errors.description ? "sell-description-error" : undefined}
          className="min-h-28"
          onChange={(e) => onChange("description", e.target.value)}
        />
        <FieldError id="sell-description-error" message={errors.description} />
      </div>
    </div>
  );
}
