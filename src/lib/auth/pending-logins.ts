/**
 * In-memory store for pending native app login sessions.
 *
 * HOW IT WORKS:
 * 1. When the native app starts Google OAuth, it generates a unique sessionId
 *    and sends it as part of the OAuth state.
 * 2. After Google OAuth completes, the callback stores the JWT tokens here,
 *    keyed by sessionId.
 * 3. The WebView (still running in the background) polls /api/auth/poll-session
 *    to check if tokens are ready.
 * 4. When tokens are found, the WebView navigates to /api/auth/app-login to
 *    set cookies.
 *
 * WHY THIS EXISTS:
 * The Chrome Custom Tab and the Capacitor WebView have SEPARATE cookie jars.
 * Trying to bridge them via farzii:// custom URL schemes is unreliable
 * across Android devices and manufacturers. This polling approach sidesteps
 * the problem entirely — no custom schemes, no bridge pages, just HTTP.
 *
 * SECURITY:
 * - Session IDs are UUID v4 (122 bits of entropy — impossible to guess)
 * - Tokens are one-time use (deleted after first claim)
 * - Auto-expire after 5 minutes
 * - Cleanup runs on every store/claim to prevent memory leaks
 */

interface PendingLogin {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

const TTL_MS = 5 * 60 * 1000; // 5 minutes

const store = new Map<string, PendingLogin>();

/** Remove expired entries to prevent memory leaks. */
function cleanup() {
  const now = Date.now();
  for (const [key, value] of store) {
    if (value.expiresAt < now) {
      store.delete(key);
    }
  }
}

/** Store tokens for a pending login session. */
export function storePendingLogin(
  sessionId: string,
  tokens: { accessToken: string; refreshToken: string }
): void {
  cleanup();
  store.set(sessionId, {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresAt: Date.now() + TTL_MS,
  });
  console.log(`[pending-logins] Stored session ${sessionId.slice(0, 8)}... (${store.size} active)`);
}

/**
 * Claim tokens for a session (one-time use).
 * Returns null if session doesn't exist or has expired.
 */
export function claimPendingLogin(
  sessionId: string
): { accessToken: string; refreshToken: string } | null {
  cleanup();
  const entry = store.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    store.delete(sessionId);
    return null;
  }
  store.delete(sessionId); // One-time use
  console.log(`[pending-logins] Claimed session ${sessionId.slice(0, 8)}...`);
  return { accessToken: entry.accessToken, refreshToken: entry.refreshToken };
}

/**
 * Check if a session has tokens ready (non-destructive peek).
 */
export function hasPendingLogin(sessionId: string): boolean {
  const entry = store.get(sessionId);
  if (!entry) return false;
  if (entry.expiresAt < Date.now()) {
    store.delete(sessionId);
    return false;
  }
  return true;
}
