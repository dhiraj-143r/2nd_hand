/**
 * BulletinFeed — server component that renders active bulletin announcements
 * at the top of the browse page. Only rendered when the user is logged in.
 *
 * This is a server component that reads directly from the DB — no API call
 * needed. The browse page already has `viewer` from getCurrentUser().
 */
import Link from "next/link";
import { ExternalLink, Megaphone, Pin } from "lucide-react";

import { db } from "@/lib/db";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/**
 * Fetch active bulletins. This is called from the server component directly.
 */
async function getActiveBulletins(campusId: string | null) {
  const now = new Date();

  return db.bulletin.findMany({
    where: {
      active: true,
      publishedAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      // Campus scope: user's campus + global bulletins
      ...(campusId
        ? {
            AND: {
              OR: [{ campusId: null }, { campusId }],
            },
          }
        : {}),
    },
    orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }],
    take: 5,
  });
}

function isNew(publishedAt: Date): boolean {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return publishedAt > oneDayAgo;
}

function timeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export async function BulletinFeed({
  campusId,
}: {
  campusId: string | null;
}) {
  const bulletins = await getActiveBulletins(campusId);

  if (bulletins.length === 0) return null;

  return (
    <section
      aria-label="Announcements"
      className="mb-5 space-y-3"
    >
      <div className="flex items-center gap-2">
        <Megaphone aria-hidden className="size-4 text-primary" />
        <h2 className="text-sm font-semibold">Announcements</h2>
        <Badge variant="secondary" className="text-[10px]">
          {bulletins.length}
        </Badge>
        <Link
          href="/announcements"
          className="ml-auto text-xs font-medium text-primary hover:underline"
        >
          View all →
        </Link>
      </div>

      <div className="space-y-2.5">
        {bulletins.map((b) => (
          <article
            key={b.id}
            className="group relative overflow-hidden rounded-xl border border-border/70 bg-card/50 transition-all duration-300 hover:border-primary/30 hover:shadow-md"
          >
            {/* Subtle gradient accent bar at top */}
            <div
              aria-hidden
              className="h-0.5 w-full bg-gradient-to-r from-primary/60 via-primary/30 to-transparent"
            />

            <div className="p-4">
              {/* Header: title + badges */}
              <div className="mb-2 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-sm font-semibold leading-tight">
                      {b.title}
                    </h3>
                    {b.pinned && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-500">
                        <Pin className="size-2.5" />
                        Pinned
                      </span>
                    )}
                    {isNew(b.publishedAt) && (
                      <Badge className="bg-primary/10 text-primary border-primary/20 text-[10px]">
                        New
                      </Badge>
                    )}
                  </div>
                </div>
                <span className="shrink-0 text-[10px] text-muted-foreground/60">
                  {timeAgo(b.publishedAt)}
                </span>
              </div>

              {/* Body text */}
              <p className="text-xs leading-relaxed text-muted-foreground line-clamp-3">
                {b.body}
              </p>

              {/* Images */}
              {b.images.length > 0 && (
                <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-none">
                  {b.images.map((url, i) => (
                    <img
                      key={i}
                      src={url}
                      alt={`${b.title} image ${i + 1}`}
                      className="h-28 w-auto max-w-[200px] shrink-0 rounded-lg border border-border/50 object-cover transition-transform duration-300 hover:scale-[1.02]"
                      loading="lazy"
                    />
                  ))}
                </div>
              )}

              {/* CTA link */}
              {b.linkUrl && (
                <div className="mt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 gap-1.5 text-xs"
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
                    <ExternalLink aria-hidden className="size-3" />
                    {b.linkLabel || "Learn more"}
                  </Button>
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
