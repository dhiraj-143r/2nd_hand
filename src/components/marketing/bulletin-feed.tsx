/**
 * BulletinFeed — slim marquee banner that scrolls bulletin titles from right
 * to left. Clicking it opens the /announcements page with full details.
 *
 * Server component — reads directly from the DB, no API call needed.
 */
import Link from "next/link";
import { Megaphone } from "lucide-react";

import { db } from "@/lib/db";

async function getActiveBulletins(campusId: string | null) {
  const now = new Date();

  return db.bulletin.findMany({
    where: {
      active: true,
      publishedAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      ...(campusId
        ? {
            AND: {
              OR: [{ campusId: null }, { campusId }],
            },
          }
        : {}),
    },
    orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }],
    take: 10,
  });
}

export async function BulletinFeed({
  campusId,
}: {
  campusId: string | null;
}) {
  const bulletins = await getActiveBulletins(campusId);

  if (bulletins.length === 0) return null;

  // Build the marquee text: title • title • title …
  const titles = bulletins.map((b) => b.title);

  return (
    <Link
      href="/announcements"
      aria-label={`${bulletins.length} announcements — tap to view`}
      className="group mb-4 flex items-center gap-2 overflow-hidden rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 transition-colors hover:bg-primary/10"
    >
      {/* Icon */}
      <span className="flex shrink-0 items-center gap-1.5">
        <Megaphone
          aria-hidden
          className="size-4 text-primary"
        />
        <span className="hidden text-xs font-semibold text-primary sm:inline">
          📢
        </span>
      </span>

      {/* Scrolling marquee */}
      <div className="relative flex-1 overflow-hidden">
        <div className="bulletin-marquee flex whitespace-nowrap">
          {/* Duplicate the content for seamless infinite loop */}
          <span className="inline-flex shrink-0 items-center gap-1 pr-12 text-xs font-medium text-foreground/80">
            {titles.map((title, i) => (
              <span key={i} className="inline-flex items-center">
                {i > 0 && (
                  <span className="mx-3 inline-block size-1 shrink-0 rounded-full bg-primary/40" />
                )}
                {title}
              </span>
            ))}
          </span>
          <span
            aria-hidden
            className="inline-flex shrink-0 items-center gap-1 pr-12 text-xs font-medium text-foreground/80"
          >
            {titles.map((title, i) => (
              <span key={i} className="inline-flex items-center">
                {i > 0 && (
                  <span className="mx-3 inline-block size-1 shrink-0 rounded-full bg-primary/40" />
                )}
                {title}
              </span>
            ))}
          </span>
        </div>
      </div>

      {/* Badge */}
      <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
        {bulletins.length} new
      </span>

      {/* Inline CSS animation — avoids needing tailwind config changes */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            .bulletin-marquee {
              animation: bulletin-scroll 20s linear infinite;
            }
            .bulletin-marquee:hover {
              animation-play-state: paused;
            }
            @keyframes bulletin-scroll {
              0% { transform: translateX(0); }
              100% { transform: translateX(-50%); }
            }
          `,
        }}
      />
    </Link>
  );
}
