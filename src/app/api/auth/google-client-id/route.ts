/**
 * GET /api/auth/google-client-id — return the public Google Client ID
 * and the canonical OAuth redirect URI.
 *
 * The client ID is safe to expose (it's in every Google login button on the
 * web). We serve it from an endpoint rather than a NEXT_PUBLIC_ env var so
 * that the build doesn't need to know the value at compile time, and so we
 * can add cache headers.
 *
 * We also return the canonical redirect URI here so the client always uses
 * the SAME redirect URI regardless of whether the user visits via
 * farzii.store or www.farzii.store. This prevents redirect_uri_mismatch
 * errors from Google.
 */
import { ok, fail } from "@/lib/api";

export async function GET() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return fail(503, "NOT_CONFIGURED", "Google Sign-In is not configured.");
  }
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.farzii.store";
  const redirectUri = `${appUrl}/api/auth/google/callback`;
  return ok(
    { clientId, redirectUri },
    { headers: { "Cache-Control": "public, max-age=3600" } }
  );
}
