/**
 * GET /api/auth/google-client-id — return the public Google Client ID.
 *
 * The client ID is safe to expose (it's in every Google login button on the
 * web). We serve it from an endpoint rather than a NEXT_PUBLIC_ env var so
 * that the build doesn't need to know the value at compile time, and so we
 * can add cache headers.
 */
import { ok, fail } from "@/lib/api";

export async function GET() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return fail(503, "NOT_CONFIGURED", "Google Sign-In is not configured.");
  }
  return ok(
    { clientId },
    { headers: { "Cache-Control": "public, max-age=3600" } }
  );
}
