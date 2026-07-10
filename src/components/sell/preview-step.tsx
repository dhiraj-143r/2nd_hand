"use client";

/**
 * Preview step: renders the listing exactly as buyers will encounter it —
 * the browse-grid card (real ItemCard component) plus the detail view
 * (gallery, price, condition, description, seller line).
 */
import * as React from "react";
import Image from "next/image";
import { Store } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { ItemCard } from "@/components/items/item-card";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  CATEGORY_LABELS,
  CONDITION_OPTIONS,
  type CategoryValue,
  type ConditionValue,
} from "@/lib/validators/item";

interface PreviewStepProps {
  title: string;
  description: string;
  priceRupees: number;
  category: CategoryValue;
  condition: ConditionValue;
  images: string[];
  seller: { name: string; hostel: string | null };
}

export function PreviewStep({
  title,
  description,
  priceRupees,
  category,
  condition,
  images,
  seller,
}: PreviewStepProps) {
  const [activeImage, setActiveImage] = React.useState(0);
  const pricePaise = priceRupees * 100;
  const conditionLabel =
    CONDITION_OPTIONS.find((o) => o.value === condition)?.label ?? condition;

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        This is exactly how your listing will look. Happy with it? Hit publish.
      </p>

      {/* Detail-page preview */}
      <section
        aria-label="Listing page preview"
        className="overflow-hidden rounded-2xl border border-border bg-card"
      >
        <div className="relative aspect-[4/3] bg-muted">
          <Image
            src={images[activeImage] ?? images[0]}
            alt={title}
            fill
            sizes="(max-width: 768px) 100vw, 640px"
            className="object-cover"
          />
        </div>
        {images.length > 1 && (
          <div className="flex gap-1.5 overflow-x-auto p-2">
            {images.map((url, i) => (
              <button
                key={url}
                type="button"
                aria-label={`Show photo ${i + 1}`}
                aria-pressed={i === activeImage}
                onClick={() => setActiveImage(i)}
                className={cn(
                  "relative size-14 shrink-0 overflow-hidden rounded-lg border-2 transition-colors",
                  i === activeImage ? "border-primary" : "border-transparent"
                )}
              >
                <Image src={url} alt="" fill sizes="56px" className="object-cover" />
              </button>
            ))}
          </div>
        )}

        <div className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{CATEGORY_LABELS[category]}</Badge>
            <Badge variant="outline">{conditionLabel}</Badge>
          </div>
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-lg font-semibold text-foreground">{title}</h2>
            <p className="shrink-0 text-xl font-bold text-primary tabular-nums">
              {formatPrice(pricePaise)}
            </p>
          </div>
          <p className="text-sm whitespace-pre-line text-muted-foreground">
            {description}
          </p>
          <div className="flex items-center gap-2 border-t border-border pt-3 text-sm text-muted-foreground">
            <Store className="size-4" aria-hidden />
            <span>
              Sold by <span className="font-medium text-foreground">{seller.name}</span>
              {seller.hostel ? ` · ${seller.hostel}` : ""}
            </span>
          </div>
        </div>
      </section>

      {/* Browse-card preview */}
      <section aria-label="Browse card preview" className="space-y-2">
        <h3 className="text-sm font-medium text-muted-foreground">
          In the browse grid
        </h3>
        {/* pointer-events disabled: the card links to /items/preview */}
        <div className="pointer-events-none max-w-56">
          <ItemCard
            id="preview"
            title={title}
            price={pricePaise}
            imageUrl={images[0]}
            condition={condition}
            createdAt={new Date()}
            status="AVAILABLE"
          />
        </div>
      </section>
    </div>
  );
}
