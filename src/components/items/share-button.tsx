"use client";

/**
 * Share affordance for a listing. Uses the native Web Share sheet when the
 * browser supports it (mobile), otherwise copies the absolute link to the
 * clipboard and flashes a "Link copied" confirmation.
 *
 * `url` may be relative (e.g. "/items/abc") — it is resolved against
 * window.location.origin at CLICK time so the shared/copied link is always
 * absolute and correct for the current host (e.g. farzii.store).
 */
import * as React from "react";
import { Check, Share2 } from "lucide-react";

import { cn } from "@/lib/utils";

interface ShareButtonProps {
  /** Absolute or relative URL to share. Relative is resolved at click time. */
  url: string;
  title: string;
  /** Item id — used to record a share for the admin metric (fire-and-forget). */
  itemId: string;
  className?: string;
  /** Visual style: an icon-only circular badge (cards) or a labeled button. */
  variant?: "icon" | "labeled";
}

function toAbsolute(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  if (typeof window === "undefined") return url;
  try {
    return new URL(url, window.location.origin).toString();
  } catch {
    return url;
  }
}

export function ShareButton({
  url,
  title,
  itemId,
  className,
  variant = "icon",
}: ShareButtonProps) {
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  /** Record the share for the admin metric; failures are ignored. */
  const trackShare = () => {
    void fetch(`/api/items/${itemId}/share`, {
      method: "POST",
      keepalive: true,
    }).catch(() => {});
  };

  const flashCopied = () => {
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async (event: React.MouseEvent) => {
    // Cards wrap the whole tile in a link; don't navigate when sharing.
    event.preventDefault();
    event.stopPropagation();

    const absolute = toAbsolute(url);

    // Try Capacitor Share plugin first (native app — always shows Android share sheet)
    try {
      const { Share } = await import("@capacitor/share");
      await Share.share({
        title,
        text: title,
        url: absolute,
        dialogTitle: "Share this listing",
      });
      trackShare();
      return;
    } catch {
      // Not in native app or Share plugin not available — fall through
    }

    // Native share sheet (mobile / supported browsers). navigator.share is
    // absent in headless/desktop environments — the code must not throw there.
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url: absolute });
        trackShare(); // only counts a completed share, not a dismissal
      } catch {
        // User dismissed the sheet or share failed — nothing else to do.
      }
      return;
    }

    // Fallback: copy to clipboard and confirm.
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(absolute);
      } else {
        // Legacy fallback for insecure contexts / old browsers.
        const ta = document.createElement("textarea");
        ta.value = absolute;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      flashCopied();
      trackShare();
    } catch {
      // Clipboard blocked — silently ignore rather than break the page.
    }
  };

  if (variant === "labeled") {
    return (
      <div className="relative inline-flex">
        <button
          type="button"
          onClick={handleShare}
          aria-label="Share this listing"
          className={cn(
            "inline-flex h-11 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground shadow-xs transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
            className
          )}
        >
          {copied ? (
            <Check aria-hidden className="size-4 text-primary" />
          ) : (
            <Share2 aria-hidden className="size-4" />
          )}
          {copied ? "Link copied" : "Share"}
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label="Share this listing"
      className={cn(
        "z-10 flex size-8 items-center justify-center rounded-full bg-background/80 text-foreground shadow-sm backdrop-blur transition-all outline-none hover:scale-110 hover:bg-background focus-visible:ring-3 focus-visible:ring-ring/60 active:scale-95",
        className
      )}
    >
      {copied ? (
        <Check aria-hidden className="size-4 text-primary" />
      ) : (
        <Share2 aria-hidden className="size-4" />
      )}
      {copied && (
        <span className="pointer-events-none absolute top-full right-0 mt-1 rounded-md bg-foreground px-2 py-0.5 text-[10px] font-medium whitespace-nowrap text-background shadow-md">
          Link copied
        </span>
      )}
    </button>
  );
}
