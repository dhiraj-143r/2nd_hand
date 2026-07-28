import Link from "next/link";
import { MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { cached } from "@/lib/cache";
import { DealCountdown } from "@/components/marketing/deal-countdown";

/**
 * Deal of the Day spotlight card on the homepage.
 * Renders a glassmorphism card with animated glow, the featured item,
 * a countdown timer, and a "Chat with Seller" CTA.
 */
export async function DealOfDay({ campusId }: { campusId?: string | null }) {
  const now = new Date();

  // Cache key includes campusId so each campus gets its own cached deal.
  // 60s TTL — deals are admin-managed, change at most once per day.
  const cacheKey = `deal:${campusId ?? "global"}`;
  const deal = await cached(cacheKey, () =>
    db.dealOfDay.findFirst({
      where: {
        active: true,
        expiresAt: { gt: now },
        ...(campusId
          ? { OR: [{ campusId: null }, { campusId }] }
          : {}),
      },
      include: {
        item: {
          select: {
            id: true,
            title: true,
            price: true,
            status: true,
            sellerId: true,
            seller: { select: { name: true } },
            images: {
              select: { url: true },
              orderBy: { position: "asc" as const },
              take: 1,
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })
  );

  if (!deal || deal.item.status !== "ACTIVE") return null;

  const image = deal.item.images[0]?.url;
  const priceDisplay = `₹${Math.round(deal.item.price / 100).toLocaleString("en-IN")}`;

  return (
    <section
      aria-label="Deal of the day"
      className="mx-auto w-full max-w-6xl px-4 pt-6 md:px-6 md:pt-8"
    >
      <div
        className="relative overflow-hidden rounded-2xl border border-white/10 p-[1px]"
        style={{
          background: `linear-gradient(135deg, ${deal.glowColor}33 0%, transparent 50%, ${deal.glowColor}22 100%)`,
        }}
      >
        {/* Animated glow ring */}
        <div
          className="pointer-events-none absolute -inset-1 animate-pulse rounded-2xl opacity-40 blur-xl"
          style={{ backgroundColor: deal.glowColor }}
        />

        {/* Inner card with glassmorphism */}
        <div className="relative flex flex-col gap-4 rounded-2xl bg-card/90 p-4 backdrop-blur-sm sm:flex-row sm:items-center sm:gap-6 sm:p-6">
          {/* Badge */}
          <div className="absolute -top-0 left-4 sm:left-6">
            <span
              className="inline-flex items-center rounded-b-lg px-3 py-1 text-xs font-bold tracking-wide shadow-lg"
              style={{ backgroundColor: deal.glowColor, color: "#fff" }}
            >
              {deal.badgeText}
            </span>
          </div>

          {/* Item image */}
          {image && (
            <Link
              href={`/items/${deal.item.id}`}
              className="mt-6 shrink-0 overflow-hidden rounded-xl sm:mt-0"
            >
              <img
                src={image}
                alt={deal.item.title}
                className="aspect-square w-full rounded-xl object-cover sm:size-32"
                loading="lazy"
              />
            </Link>
          )}

          {/* Item details */}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Link
              href={`/items/${deal.item.id}`}
              className="text-lg font-bold leading-tight hover:text-primary sm:text-xl"
            >
              {deal.item.title}
            </Link>

            <p className="text-sm text-muted-foreground">
              by {deal.item.seller.name}
            </p>

            <p className="text-2xl font-extrabold tracking-tight" style={{ color: deal.glowColor }}>
              {priceDisplay}
            </p>

            {/* Countdown */}
            <DealCountdown expiresAt={deal.expiresAt.toISOString()} glowColor={deal.glowColor} />
          </div>

          {/* CTA */}
          <div className="shrink-0">
            <Button
              size="lg"
              className="w-full sm:w-auto"
              style={{ backgroundColor: deal.glowColor, color: "#fff" }}
              render={<Link href={`/items/${deal.item.id}`} />}
            >
              <MessageCircle aria-hidden data-icon="inline-start" />
              View deal
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
