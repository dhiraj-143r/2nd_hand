/**
 * Lightweight in-memory TTL cache for data that changes rarely.
 *
 * Use case: admin-managed content (SiteConfig, GreetingTemplates, DealOfDay,
 * Announcements, MarketingMedia) is read on every single page load but changes
 * at most a few times per day. Hitting Postgres for these on every request is
 * pure waste under load — a 60-second in-memory cache eliminates thousands of
 * redundant queries per minute with zero staleness risk for admin content.
 *
 * This is NOT a request-scoped React `cache()` — it's a process-level cache
 * that survives across requests within the same Node process/ECS task.
 *
 * TTL is intentionally short (60s default) so admin changes appear within a
 * minute without needing any cache-invalidation plumbing.
 */

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

// Persist the cache map on globalThis so Next.js dev-mode module reloads
// don't silently reset it (same pattern as db.ts and rate-limit.ts).
const globalCache = globalThis as unknown as {
  __ttlCache?: Map<string, CacheEntry<unknown>>;
};
globalCache.__ttlCache ??= new Map();
const store = globalCache.__ttlCache;

/** Default TTL: 60 seconds — admin content refreshes within a minute. */
const DEFAULT_TTL_MS = 60_000;

/**
 * Get a value from cache, or compute + store it if missing/expired.
 *
 * @param key   Unique cache key (e.g. "siteConfig:global", "deal:campusXyz").
 * @param fn    Async function that fetches the fresh value.
 * @param ttlMs How long the cached value stays valid (default 60s).
 */
export async function cached<T>(
  key: string,
  fn: () => Promise<T>,
  ttlMs = DEFAULT_TTL_MS
): Promise<T> {
  const now = Date.now();
  const hit = store.get(key) as CacheEntry<T> | undefined;

  if (hit && hit.expiresAt > now) {
    return hit.data;
  }

  const data = await fn();
  store.set(key, { data, expiresAt: now + ttlMs });

  // Opportunistic cleanup: if the cache grows beyond 500 entries (shouldn't
  // happen in practice — we have ~10–20 keys), evict expired entries.
  if (store.size > 500) {
    for (const [k, v] of store) {
      if (v.expiresAt <= now) store.delete(k);
    }
  }

  return data;
}
