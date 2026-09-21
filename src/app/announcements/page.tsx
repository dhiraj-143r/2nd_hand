import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ExternalLink, Megaphone, Pin } from "lucide-react";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = {
  title: "Announcements",
  description: "Stay updated with the latest announcements and updates.",
};

export const dynamic = "force-dynamic";

function timeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function isNew(publishedAt: Date): boolean {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return publishedAt > oneDayAgo;
}

export default async function AnnouncementsPage() {
  const viewer = await getCurrentUser();
  if (!viewer) notFound();

  const now = new Date();
  const bulletins = await db.bulletin.findMany({
    where: {
      active: true,
      publishedAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      ...(viewer.campusId
        ? {
            AND: {
              OR: [{ campusId: null }, { campusId: viewer.campusId }],
            },
          }
        : {}),
    },
    orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }],
  });

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 md:px-6 md:py-8">
      {/* Back link */}
      <Link
        href="/browse"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Browse
      </Link>

      {/* Header */}
      <div className="mb-6 flex items-center gap-2.5">
        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10">
          <Megaphone aria-hidden className="size-5 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight">Announcements</h1>
          <p className="text-sm text-muted-foreground">
            {bulletins.length}{" "}
            {bulletins.length === 1 ? "announcement" : "announcements"}
          </p>
        </div>
      </div>

      {/* Empty state */}
      {bulletins.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
          <div className="relative">
            <div
              aria-hidden
              className="absolute -inset-3 rounded-full bg-primary/10 blur-md"
            />
            <div className="relative flex size-16 items-center justify-center rounded-full border border-primary/20 bg-accent">
              <Megaphone aria-hidden className="size-8 text-primary" />
            </div>
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">No announcements yet</h2>
            <p className="max-w-sm text-sm text-muted-foreground">
              Check back later — we&apos;ll post updates, deals, and campus news
              here.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {bulletins.map((b) => (
            <article
              key={b.id}
              className="group relative overflow-hidden rounded-xl border border-border/70 bg-card/50 transition-all duration-300 hover:border-primary/30 hover:shadow-md"
            >
              {/* Accent bar */}
              <div
                aria-hidden
                className="h-0.5 w-full bg-gradient-to-r from-primary/60 via-primary/30 to-transparent"
              />

              <div className="p-5">
                {/* Header */}
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold leading-tight">
                        {b.title}
                      </h2>
                      {b.pinned && (
                        <span className="inline-flex items-center gap-0.5 text-xs text-amber-500">
                          <Pin className="size-3" />
                          Pinned
                        </span>
                      )}
                      {isNew(b.publishedAt) && (
                        <Badge className="border-primary/20 bg-primary/10 text-xs text-primary">
                          New
                        </Badge>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground/60">
                    {timeAgo(b.publishedAt)}
                  </span>
                </div>

                {/* Full body text */}
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {b.body}
                </p>

                {/* Images — full width */}
                {b.images.length > 0 && (
                  <div className="mt-4 flex gap-3 overflow-x-auto scrollbar-none">
                    {b.images.map((url, i) => (
                      <img
                        key={i}
                        src={url}
                        alt={`${b.title} image ${i + 1}`}
                        className="h-40 w-auto max-w-[280px] shrink-0 rounded-xl border border-border/50 object-cover transition-transform duration-300 hover:scale-[1.02]"
                        loading="lazy"
                      />
                    ))}
                  </div>
                )}

                {/* CTA link */}
                {b.linkUrl && (
                  <div className="mt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      render={
                        <Link
                          href={b.linkUrl}
                          target={
                            b.linkUrl.startsWith("http") ? "_blank" : undefined
                          }
                          rel={
                            b.linkUrl.startsWith("http")
                              ? "noopener noreferrer"
                              : undefined
                          }
                        />
                      }
                    >
                      <ExternalLink aria-hidden className="size-3.5" />
                      {b.linkLabel || "Learn more"}
                    </Button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
