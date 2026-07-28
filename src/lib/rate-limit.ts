/**
 * Sliding-window rate limiter.
 *
 * Two interchangeable backends behind one storage-agnostic, async interface so
 * call sites never change:
 *   - InMemorySlidingWindowLimiter — dev / single instance (no external deps).
 *   - RedisSlidingWindowLimiter    — multi-instance production (sorted-set
 *     sliding window shared across every ECS/Fargate task).
 *
 * Backend selection is by REDIS_URL: set → Redis, unset/empty → in-memory. A
 * Redis outage FAILS OPEN (requests are allowed) — a cache blip must never lock
 * every user out of login.
 */
import { randomBytes } from "node:crypto";
import Redis from "ioredis";

export interface RateLimitResult {
  success: boolean;
  /** Attempts remaining in the current window. */
  remaining: number;
  /** Seconds until the oldest counted attempt leaves the window. */
  retryAfterSeconds: number;
}

export interface RateLimiter {
  limit(key: string): Promise<RateLimitResult>;
}

class InMemorySlidingWindowLimiter implements RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number
  ) {}

  async limit(key: string): Promise<RateLimitResult> {
    const now = Date.now();
    const cutoff = now - this.windowMs;

    const timestamps = (this.hits.get(key) ?? []).filter((t) => t > cutoff);

    if (timestamps.length >= this.max) {
      this.hits.set(key, timestamps);
      const retryAfterMs = timestamps[0] + this.windowMs - now;
      return {
        success: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
      };
    }

    timestamps.push(now);
    this.hits.set(key, timestamps);

    // Opportunistic garbage collection so the map doesn't grow unbounded.
    if (this.hits.size > 10_000) {
      for (const [k, v] of this.hits) {
        if (v.every((t) => t <= cutoff)) this.hits.delete(k);
      }
    }

    return {
      success: true,
      remaining: this.max - timestamps.length,
      retryAfterSeconds: 0,
    };
  }
}

// ---------------------------------------------------------------------------
// Redis backend — one shared connection, sorted-set sliding window.
// ---------------------------------------------------------------------------

/** Key namespace so limiter keys can't collide with other Redis usage. */
const REDIS_KEY_PREFIX = "rl:";

// Keep the ioredis client on globalThis so Next.js dev-mode module reloads
// (and multiple imports of this module) reuse a single connection.
const globalRedis = globalThis as unknown as { __rlRedisClient?: Redis };

let lastRedisErrorLog = 0;
function logRedisError(context: string, err: unknown): void {
  // Throttle so a connection outage doesn't flood logs (errors can fire per op).
  const now = Date.now();
  if (now - lastRedisErrorLog < 30_000) return;
  lastRedisErrorLog = now;
  console.error(`[rate-limit] Redis error (${context}); failing open:`, err);
}

/** Lazily create (once) and return the shared ioredis client, or null. */
function getRedis(): Redis | null {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;
  if (!globalRedis.__rlRedisClient) {
    const client = new Redis(url, {
      // Reject commands after a few retries rather than queueing forever, so a
      // dead Redis surfaces quickly and we can fail open.
      maxRetriesPerRequest: 2,
      // Attaching an error handler prevents ioredis from throwing unhandled
      // 'error' events (which would crash the process) during outages.
    });
    client.on("error", (err) => logRedisError("connection", err));
    globalRedis.__rlRedisClient = client;
  }
  return globalRedis.__rlRedisClient;
}

class RedisSlidingWindowLimiter implements RateLimiter {
  constructor(
    private readonly max: number,
    private readonly windowMs: number
  ) {}

  async limit(key: string): Promise<RateLimitResult> {
    const redis = getRedis();
    // No client (shouldn't happen — factory only picks Redis when configured):
    // fail open rather than block traffic.
    if (!redis) return { success: true, remaining: this.max, retryAfterSeconds: 0 };

    const redisKey = `${REDIS_KEY_PREFIX}${key}`;
    const now = Date.now();
    const cutoff = now - this.windowMs;
    // Unique member so concurrent hits in the same millisecond don't overwrite.
    const member = `${now}-${randomBytes(6).toString("hex")}`;

    try {
      // Single round-trip: drop expired entries, record this hit, count the
      // window, and refresh the key TTL so idle keys self-evict.
      const results = await redis
        .multi()
        .zremrangebyscore(redisKey, 0, cutoff)
        .zadd(redisKey, now, member)
        .zcard(redisKey)
        .pexpire(redisKey, this.windowMs)
        .exec();

      // A null result means the transaction was discarded — fail open.
      if (!results) return { success: true, remaining: this.max, retryAfterSeconds: 0 };

      const zcardEntry = results[2];
      const zcardErr = zcardEntry?.[0];
      if (zcardErr) throw zcardErr;
      const count = Number(zcardEntry?.[1] ?? 0);

      if (count > this.max) {
        // Over the limit: a rejected attempt must NOT consume a slot (matches
        // the in-memory semantics), so remove the member we just added.
        await redis.zrem(redisKey, member);

        // retryAfter derives from when the oldest remaining hit leaves the window.
        let retryAfterMs = this.windowMs;
        const oldest = await redis.zrange(redisKey, 0, 0, "WITHSCORES");
        if (oldest.length >= 2) {
          retryAfterMs = Number(oldest[1]) + this.windowMs - now;
        }
        return {
          success: false,
          remaining: 0,
          retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
        };
      }

      return {
        success: true,
        remaining: Math.max(0, this.max - count),
        retryAfterSeconds: 0,
      };
    } catch (err) {
      // FAIL OPEN — a Redis outage must never lock users out.
      logRedisError("limit", err);
      return { success: true, remaining: this.max, retryAfterSeconds: 0 };
    }
  }
}

// Log the active backend exactly once at startup.
let backendLogged = false;
function logBackendOnce(usingRedis: boolean): void {
  if (backendLogged) return;
  backendLogged = true;
  console.info(
    `[rate-limit] backend: ${
      usingRedis ? "redis (multi-instance, REDIS_URL)" : "in-memory (single-instance)"
    }`
  );
}

/**
 * Factory — Redis-backed when REDIS_URL is set, otherwise in-memory. Selection
 * happens per call, but all named limiters below resolve it at module load.
 */
export function createRateLimiter(max: number, windowMs: number): RateLimiter {
  const usingRedis = Boolean(process.env.REDIS_URL?.trim());
  logBackendOnce(usingRedis);
  return usingRedis
    ? new RedisSlidingWindowLimiter(max, windowMs)
    : new InMemorySlidingWindowLimiter(max, windowMs);
}

// Keep limiter state on globalThis so Next.js dev-mode module reloads don't
// silently reset the counters.
const globalStore = globalThis as unknown as {
  __rateLimiters?: Record<string, RateLimiter>;
};
globalStore.__rateLimiters ??= {};

function shared(name: string, max: number, windowMs: number): RateLimiter {
  const store = globalStore.__rateLimiters!;
  store[name] ??= createRateLimiter(max, windowMs);
  return store[name];
}

/**
 * Named limiter backed by the globalThis store — use this from route modules
 * so per-route module instances / dev reloads share one set of counters.
 */
export const sharedRateLimiter = shared;

const MINUTE = 60_000;

/** 5 attempts / minute / IP */
export const loginLimiter = shared("login", 5, MINUTE);
/** 3 attempts / minute / IP */
export const signupLimiter = shared("signup", 3, MINUTE);
/** 3 attempts / minute / IP */
export const resendVerificationLimiter = shared("resend-verification", 3, MINUTE);
/** 10 attempts / minute / IP */
export const otpVerifyLimiter = shared("verify-otp", 10, MINUTE);

/** Best-effort client IP for rate-limit keying (trusts proxy headers in dev). */
export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

/**
 * Global API rate limiter — 100 requests / minute / IP.
 *
 * Protects ALL API endpoints against brute-force abuse, not just auth. Without
 * this, someone could hammer /api/items, /api/conversations, /api/browse etc.
 * with thousands of requests per second. Individual endpoints have tighter
 * per-user limits above; this is the backstop that prevents a single IP from
 * overwhelming the server regardless of which endpoints they hit.
 */
export const globalApiLimiter = shared("global-api", 100, MINUTE);

