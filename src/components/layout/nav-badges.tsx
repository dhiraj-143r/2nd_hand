"use client";

/**
 * Unread badges for the navbar and bottom-nav.
 *
 * One module-level store fetches GET /api/me/badges (two indexed counts) and
 * every badge instance subscribes to it, so navbar + bottom-nav cost a single
 * request. The store re-fetches on client-side navigation (pathname change)
 * and can be invalidated imperatively (e.g. after marking a thread read) via
 * `invalidateBadges()`. Signed-out users get zeros and no badge.
 */
import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

interface Badges {
  chats: number;
  notifications: number;
}

const ZERO: Badges = { chats: 0, notifications: 0 };

let current: Badges = ZERO;
let lastFetchedKey: string | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

async function fetchBadges(): Promise<void> {
  try {
    const res = await fetch("/api/me/badges", { cache: "no-store" });
    if (!res.ok) {
      current = ZERO; // signed out (401) or transient error — hide badges
    } else {
      const json = (await res.json()) as { data?: Partial<Badges> };
      current = {
        chats: json.data?.chats ?? 0,
        notifications: json.data?.notifications ?? 0,
      };
    }
  } catch {
    // Keep the last known counts on network blips.
  } finally {

    emit();
  }
}

function refresh(key: string) {
  if (key === lastFetchedKey) return; // already fetched (or fetching) for this nav
  lastFetchedKey = key;
  void fetchBadges();
}

/** Force a re-fetch (call after read actions so badges drop immediately). */
export function invalidateBadges() {
  lastFetchedKey = null;
  void fetchBadges();
}

export function useBadges(): Badges {
  const pathname = usePathname();

  useEffect(() => {
    refresh(pathname);
  }, [pathname]);

  return useSyncExternalStore(
    subscribe,
    () => current,
    () => ZERO
  );
}

/**
 * Count bubble for nav icons. Renders nothing at zero. Wrap the icon and this
 * in a relative container.
 */
export function UnreadCountBadge({
  kind,
  className,
}: {
  kind: keyof Badges;
  className?: string;
}) {
  const badges = useBadges();
  const count = badges[kind];
  if (count === 0) return null;
  return (
    <span
      aria-hidden
      className={cn(
        "absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[0.625rem] leading-none font-bold text-primary-foreground tabular-nums ring-2 ring-background",
        className
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

/** Small dot variant (used for the notifications bell). */
export function UnreadDot({
  kind,
  className,
}: {
  kind: keyof Badges;
  className?: string;
}) {
  const badges = useBadges();
  if (badges[kind] === 0) return null;
  return (
    <span
      aria-hidden
      className={cn(
        "absolute top-0.5 right-0.5 size-2 rounded-full bg-primary ring-2 ring-background",
        className
      )}
    />
  );
}
