"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * Google Sign-In button using the standard OAuth2 redirect flow.
 *
 * When the user clicks this button, we redirect them to Google's
 * authorization page. Google authenticates them and redirects back
 * to our callback URL (/api/auth/google/callback).
 *
 * This is the same flow used by Gmail, YouTube, and every major app.
 * It's 100% reliable — no popup blockers, no cooldown, no browser quirks.
 */
export function GoogleSignInButton({
  nextPath = "/",
  className,
}: {
  nextPath?: string;
  className?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setLoading(true);
    setError(null);

    try {
      // Fetch the client ID and canonical redirect URI from our API.
      // The server always returns the same redirect URI based on
      // NEXT_PUBLIC_APP_URL, so it doesn't matter if the user visits
      // via farzii.store or www.farzii.store.
      const res = await fetch("/api/auth/google-client-id");
      const body = await res.json();

      if (!body.success || !body.data?.clientId) {
        setError("Google Sign-In is not configured. Please contact support.");
        setLoading(false);
        return;
      }

      const clientId = body.data.clientId;
      const redirectUri = body.data.redirectUri;

      // Build Google's OAuth2 authorization URL.
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "openid email profile",
        state: nextPath, // passed back to us in the callback
        access_type: "online",
        prompt: "select_account", // always show account chooser
      });

      // Redirect to Google — user authenticates there and comes back.
      window.location.assign(
        `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
      );
    } catch {
      setError("Could not start Google Sign-In. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="outline"
        size="lg"
        className={`w-full gap-2.5 ${className ?? ""}`}
        onClick={handleClick}
        disabled={loading}
      >
        <GoogleIcon />
        {loading ? "Redirecting to Google…" : "Sign in with Google"}
      </Button>
      {error && <p className="text-center text-xs text-destructive">{error}</p>}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 48 48"
      aria-hidden
      className="shrink-0"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
      <path fill="none" d="M0 0h48v48H0z" />
    </svg>
  );
}
