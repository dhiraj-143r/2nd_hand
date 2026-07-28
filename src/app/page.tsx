import Link from "next/link";


import { SummaryCard } from "@/components/items/summary-card";
import { CATEGORIES } from "@/components/browse/constants";
import { Button } from "@/components/ui/button";

import { getCurrentUser } from "@/lib/auth/session";
import { getGuestCampusId } from "@/lib/auth/guest";
import { resolveVisibleCampusIds } from "@/lib/campus";
import { searchItems, type ItemSummary } from "@/lib/items-query";
import { AppDownloadButton } from "@/components/app-download-button";
import { DealOfDay } from "@/components/marketing/deal-of-day";
import { PersonalizedGreeting } from "@/components/marketing/personalized-greeting";
import { ActivityToasts } from "@/components/marketing/activity-toasts";
import { PromoCarousel } from "@/components/marketing/promo-carousel";
import { WhatsappHomeBanner } from "@/components/marketing/whatsapp-home-banner";

function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-border/60">
      {/* Decorative background: soft brand glows + dot grid, fades out */}
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-gradient-to-b from-accent/60 via-background to-background" />
        <div
          className="absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black,transparent)]"
          style={{
            backgroundImage:
              "radial-gradient(color-mix(in oklch, var(--primary) 35%, transparent) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        />
        <div className="absolute -top-24 -left-24 size-72 rounded-full bg-primary/15 blur-3xl" />
        <div className="absolute -top-16 right-[-10%] size-80 rounded-full bg-highlight/20 blur-3xl" />
      </div>

      <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-6 px-4 py-8 text-center md:gap-8 md:px-6 md:py-14">

        <PersonalizedGreeting />

        <div className="flex w-full max-w-sm flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row">
          <Button
            size="lg"
            className="h-11 px-6 text-base"
            render={<Link href="/browse" />}
          >
            Browse items
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="h-11 px-6 text-base"
            render={<Link href="/sell" />}
          >
            Sell something
          </Button>
          <AppDownloadButton />
        </div>
      </div>
    </section>
  );
}


function CategoryRow() {
  // Unique accent colors per category for the icon background
  const categoryColors: Record<string, string> = {
    books: "#3b82f6",       // blue
    electronics: "#8b5cf6", // violet
    cycle: "#10b981",       // emerald
    furniture: "#f59e0b",   // amber
    kitchen: "#ef4444",     // red
    sports: "#06b6d4",      // cyan
    apparel: "#ec4899",     // pink
    stationery: "#f97316",  // orange
    other: "#6b7280",       // gray
  };

  return (
    <section
      aria-label="Browse by category"
      className="mx-auto w-full max-w-6xl px-4 pt-6 md:px-6 md:pt-8"
    >
      <ul className="scrollbar-none -mx-4 flex snap-x gap-2.5 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
        {CATEGORIES.map((category) => {
          const Icon = category.icon;
          const color = categoryColors[category.slug] ?? "#22c55e";
          return (
            <li key={category.slug} className="snap-start">
              <Link
                href={`/browse?category=${category.slug}`}
                className="group/cat flex shrink-0 items-center gap-2.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium whitespace-nowrap shadow-xs outline-none transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-accent hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95"
              >
                <span
                  className="flex size-7 items-center justify-center rounded-full transition-all duration-300 group-hover/cat:scale-110 group-hover/cat:shadow-lg"
                  style={{
                    backgroundColor: `${color}15`,
                    boxShadow: `0 0 0 0 ${color}00`,
                  }}
                >
                  <Icon
                    aria-hidden
                    className="size-4 transition-all duration-300 group-hover/cat:animate-bounce-icon"
                    style={{ color }}
                  />
                </span>
                <span className="transition-colors group-hover/cat:text-foreground">
                  {category.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <style>{`
        @keyframes bounce-icon {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          25% { transform: translateY(-3px) rotate(-5deg); }
          50% { transform: translateY(-5px) rotate(0deg); }
          75% { transform: translateY(-3px) rotate(5deg); }
        }
        .group-hover\\/cat\\:animate-bounce-icon {
          animation: none;
        }
        .group\\/cat:hover .group-hover\\/cat\\:animate-bounce-icon {
          animation: bounce-icon 0.5s ease-in-out;
        }
      `}</style>
    </section>
  );
}

function FreshSection({ items }: { items: ItemSummary[] }) {
  return (
    <section
      aria-labelledby="fresh-heading"
      className="mx-auto w-full max-w-6xl px-4 py-10 md:px-6 md:py-14"
    >
      <div className="mb-5 flex items-end justify-between gap-4 md:mb-7">
        <div>
          <h2
            id="fresh-heading"
            className="text-xl font-bold tracking-tight md:text-2xl"
          >
            Fresh on campus
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Just listed by seniors near you
          </p>
        </div>
        <Button variant="ghost" render={<Link href="/browse" />}>
          View all
        </Button>
      </div>

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-card/50 px-4 py-10 text-center text-sm text-muted-foreground">
          Nothing listed yet — be the first senior to{" "}
          <Link
            href="/sell"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            sell something
          </Link>
          .
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {items.map((item) => (
            <SummaryCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </section>
  );
}

export default async function Home() {
  const viewer = await getCurrentUser();
  const campusId = viewer?.campusId ?? (await getGuestCampusId());
  const viewerCampusIds = await resolveVisibleCampusIds(campusId);

  const { items } = await searchItems({ take: 8, activeOnly: true, viewerCampusIds });

  return (
    <>
      <Hero />
      <PromoCarousel campusId={viewer?.campusId} isLoggedIn={!!viewer} />
      <WhatsappHomeBanner />
      <CategoryRow />
      <DealOfDay campusId={viewer?.campusId} />
      <FreshSection items={items} />
      <ActivityToasts />
    </>
  );
}
