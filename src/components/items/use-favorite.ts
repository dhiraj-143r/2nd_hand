"use client";

/**
 * Shared favorite state for every heart on the page.
 *
 * One module-level store keyed by itemId keeps the item-card heart, the
 * detail-page button, and the /favorites grid in agreement — toggling any
 * instance updates all of them. Grids are server-rendered viewer-agnostic,
 * so the store hydrates once per page load from GET /api/me/favorites
 * (ids only); explicit `initialFavorited` props (detail page, /favorites)
 * seed it immediately.
 *
 * Toggle protocol: optimistic flip + count nudge, then reconcile to the
 * server's { favorited, count } response — the server is the authority, the
 * optimistic state is just intent. Errors roll back; 401 redirects to login
 * with a `next` back-link.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

interface FavoriteEntry {
  favorited: boolean;
  /** Count delta vs the server-rendered count (kept per-item, not absolute,
   *  so cards rendered with different counts stay individually correct). */
  countDelta: number;
}

const store = new Map<string, FavoriteEntry>();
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

function getEntry(itemId: string): FavoriteEntry | undefined {
  return store.get(itemId);
}

function setEntry(itemId: string, entry: FavoriteEntry) {
  store.set(itemId, entry);
  emit();
}

// --- one-shot hydration of the viewer's favorite ids ------------------------

let hydrationPromise: Promise<void> | null = null;

function hydrateViewerFavorites(): Promise<void> {
  hydrationPromise ??= (async () => {
    try {
      const res = await fetch("/api/me/favorites", { cache: "no-store" });
      if (!res.ok) return; // 401 = signed out: hearts stay empty
      const json = (await res.json()) as { data?: { itemIds?: string[] } };
      for (const id of json.data?.itemIds ?? []) {
        // Don't clobber entries already seeded or optimistically toggled.
        if (!store.has(id)) store.set(id, { favorited: true, countDelta: 0 });
      }
      emit();
    } catch {
      // Offline — hearts start empty; the toggle round-trip still reconciles.
    }
  })();
  return hydrationPromise;
}

// --- hook --------------------------------------------------------------------

export interface UseFavoriteOptions {
  /** Server-rendered favorite count for this item. */
  initialCount?: number;
  /** Authoritative initial state when the server page knows it (detail page,
   *  /favorites grid). Omit in viewer-agnostic grids — the store hydrates. */
  initialFavorited?: boolean;
}

export function useFavorite(itemId: string, options: UseFavoriteOptions = {}) {
  const { initialCount = 0, initialFavorited } = options;
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);

  // Seed authoritative initial state exactly once (before first snapshot read
  // matters is fine — the store is client-only and effects run pre-paint use).
  useEffect(() => {
    if (initialFavorited !== undefined && !store.has(itemId)) {
      setEntry(itemId, { favorited: initialFavorited, countDelta: 0 });
    } else if (initialFavorited === undefined) {
      void hydrateViewerFavorites();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId]);

  const entry = useSyncExternalStore(
    subscribe,
    () => getEntry(itemId),
    () => undefined
  );

  const favorited = entry?.favorited ?? initialFavorited ?? false;
  const count = Math.max(0, initialCount + (entry?.countDelta ?? 0));

  const toggle = useCallback(async () => {
    if (inFlight.current) return; // one toggle at a time per instance
    inFlight.current = true;
    setPending(true);

    const before: FavoriteEntry = getEntry(itemId) ?? {
      favorited: initialFavorited ?? false,
      countDelta: 0,
    };
    const optimistic: FavoriteEntry = {
      favorited: !before.favorited,
      countDelta: before.countDelta + (before.favorited ? -1 : 1),
    };
    setEntry(itemId, optimistic);

    try {
      const res = await fetch(`/api/items/${itemId}/favorite`, {
        method: "POST",
      });

      if (res.status === 401) {
        setEntry(itemId, before);
        // Read the location at click time — avoids useSearchParams(), which
        // would force a Suspense boundary onto every page with a heart.
        const next = encodeURIComponent(
          window.location.pathname + window.location.search
        );
        router.push(`/login?next=${next}`);
        return;
      }

      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        data?: { favorited: boolean; count: number };
      } | null;

      if (!res.ok || !json?.success || !json.data) {
        setEntry(itemId, before); // rollback (own item, rate limit, 5xx…)
        return;
      }

      // Reconcile to server truth — absolute count back into a delta.
      setEntry(itemId, {
        favorited: json.data.favorited,
        countDelta: json.data.count - initialCount,
      });
    } catch {
      setEntry(itemId, before); // network failure — rollback
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }, [itemId, initialCount, initialFavorited, router]);

  return { favorited, count, pending, toggle };
}
