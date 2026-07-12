"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

interface ApiEnvelope {
  success: boolean;
  data?: { needsCampus?: boolean };
  error?: { code: string; message: string };
}

/**
 * Google Sign-In button using Google Identity Services (GIS).
 *
 * Loads the GIS script on first click (not on page load — saves bandwidth
 * and respects privacy). The GIS library renders nothing; we control the
 * button ourselves for a consistent UI.
 *
 * Security:
 *   - Only ever sends the ID token to our own server.
 *   - Token is verified server-side (signature + audience + issuer).
 *   - Script loaded from accounts.google.com (trusted origin).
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
      // Load the GIS script if not already present.
      if (!window.google?.accounts?.id) {
        await loadGisScript();
      }

      const clientId = await fetchGoogleClientId();
      if (!clientId) {
        setError("Google Sign-In is not configured. Please contact support.");
        setLoading(false);
        return;
      }

      // Initialize GIS and prompt One Tap.
      const gis = window.google!.accounts.id;
      gis.initialize({
        client_id: clientId,
        callback: handleCredentialResponse,
        auto_select: false,
        cancel_on_tap_outside: true,
      });

      // Use the popup flow (works on all browsers, mobile-friendly).
      gis.prompt((notification) => {
        if (
          notification.isNotDisplayed() ||
          notification.isSkippedMoment()
        ) {
          // One Tap was blocked (popup blocker, cooldown). Fall back to
          // the standard Google Sign-In button flow.
          // Create a temporary container for the Google button
          const container = document.createElement("div");
          container.style.cssText = "position:fixed;top:-9999px;left:-9999px;";
          document.body.appendChild(container);

          gis.renderButton(container, {
            type: "standard",
            size: "large",
          });

          // Auto-click the rendered Google button
          const btn = container.querySelector<HTMLElement>(
            'div[role="button"]'
          );
          if (btn) {
            btn.click();
          } else {
            setError("Could not open Google Sign-In. Please try again.");
            setLoading(false);
          }

          // Clean up after a delay
          setTimeout(() => container.remove(), 30_000);
        }
      });
    } catch (err) {
      console.error("[google-sign-in] error:", err);
      setError("Could not start Google Sign-In. Please try again.");
      setLoading(false);
    }
  }

  async function handleCredentialResponse(response: { credential: string }) {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: response.credential }),
      });
      const body = (await res.json()) as ApiEnvelope;

      if (body.success) {
        // If user has no campus, redirect to campus picker.
        if (body.data?.needsCampus) {
          window.location.assign(
            `/select-campus?next=${encodeURIComponent(nextPath)}`
          );
        } else {
          window.location.assign(nextPath);
        }
        return;
      }

      setError(body.error?.message ?? "Google Sign-In failed. Please try again.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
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
        {loading ? "Signing in…" : "Sign in with Google"}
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

// ---- Script loader ----

let gisScriptPromise: Promise<void> | null = null;

function loadGisScript(): Promise<void> {
  if (gisScriptPromise) return gisScriptPromise;
  gisScriptPromise = new Promise<void>((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Google Identity Services"));
    document.head.appendChild(script);
  });
  return gisScriptPromise;
}

// ---- Client ID fetcher ----

let cachedClientId: string | null = null;

async function fetchGoogleClientId(): Promise<string | null> {
  if (cachedClientId) return cachedClientId;
  // The client ID is public and safe to expose. We fetch it from a tiny
  // API endpoint so it's not hardcoded in the client bundle.
  try {
    const res = await fetch("/api/auth/google-client-id");
    const body = await res.json();
    if (body.success && body.data?.clientId) {
      cachedClientId = body.data.clientId;
      return cachedClientId;
    }
  } catch {
    // Fall through
  }
  return null;
}

// ---- GIS type declarations ----

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          prompt: (
            callback?: (notification: {
              isNotDisplayed: () => boolean;
              isSkippedMoment: () => boolean;
              isDismissedMoment: () => boolean;
            }) => void
          ) => void;
          renderButton: (
            element: HTMLElement,
            config: {
              type?: string;
              size?: string;
              text?: string;
              shape?: string;
              theme?: string;
            }
          ) => void;
        };
      };
    };
  }
}
