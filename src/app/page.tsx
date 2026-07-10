import Link from "next/link";
import { PackageOpen, Sparkles, Users } from "lucide-react";

import { SummaryCard } from "@/components/items/summary-card";
import { CATEGORIES } from "@/components/browse/constants";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { resolveVisibleCampusIds } from "@/lib/campus";
import { searchItems, type ItemSummary } from "@/lib/items-query";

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

      <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-6 px-4 py-16 text-center md:gap-8 md:px-6 md:py-24">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
          <Sparkles aria-hidden className="size-3.5" />
          Seniors sell. Freshers save.
        </p>

        <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-balance md:text-6xl">
          Your campus.{" "}
          <span className="text-primary">Your marketplace.</span>
        </h1>

        <p className="max-w-xl text-base text-pretty text-muted-foreground md:text-lg">
          Books, cycles, mattresses, electronics — everything a fresher needs,
          straight from seniors on your campus. No shipping, no strangers.
        </p>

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
        </div>
      </div>
    </section>
  );
}

function StatsStrip({
  liveItems,
  students,
}: {
  liveItems: number;
  students: number;
}) {
  return (
    <section
      aria-label="Marketplace stats"
      className="mx-auto flex w-full max-w-6xl items-center justify-center gap-6 px-4 pt-6 md:px-6 md:pt-8"
    >
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <PackageOpen aria-hidden className="size-4 text-primary" />
        <span>
          <strong className="font-semibold text-foreground tabular-nums">
            {liveItems}
          </strong>{" "}
          items live
        </span>
      </p>
      <span aria-hidden className="text-border">
        ·
      </span>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Users aria-hidden className="size-4 text-primary" />
        <span>
          <strong className="font-semibold text-foreground tabular-nums">
            {students}
          </strong>{" "}
          students
        </span>
      </p>
    </section>
  );
}

function CategoryRow() {
  return (
    <section
      aria-label="Browse by category"
      className="mx-auto w-full max-w-6xl px-4 pt-6 md:px-6 md:pt-8"
    >
      <ul className="scrollbar-none -mx-4 flex snap-x gap-2.5 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
        {CATEGORIES.map((category) => {
          const Icon = category.icon;
          return (
            <li key={category.slug} className="snap-start">
              <Link
                href={`/browse?category=${category.slug}`}
                className="flex shrink-0 items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium whitespace-nowrap shadow-xs outline-none transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-accent"
              >
                <Icon aria-hidden className="size-4 text-primary" />
                {category.label}
              </Link>
            </li>
          );
        })}
      </ul>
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
  const viewerCampusIds = await resolveVisibleCampusIds(viewer?.campusId);

  const [{ items }, liveItems, students] = await Promise.all([
    searchItems({ take: 8, activeOnly: true, viewerCampusIds }),
    db.item.count({ where: { status: "ACTIVE" } }),
    db.user.count(),
  ]);

  return (
    <>
      <Hero />
      <StatsStrip liveItems={liveItems} students={students} />
      <CategoryRow />
      <FreshSection items={items} />
    </>
  );
}
