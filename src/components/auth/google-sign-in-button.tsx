"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";

/**
 * Detects if running inside the FARZii native app.
 */
function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if ((window as any).Capacitor?.isNativePlatform?.()) return true;
  } catch {}
  if (navigator.userAgent.includes("FARZii-Android")) return true;
  try {
    if ((window as any).Capacitor?.getPlatform?.() === "android") return true;
  } catch {}
  return false;
}

/**
 * Google Sign-In button.
 *
 * NATIVE APP FLOW (uses native Google Sign-In SDK):
 *   1. Shows native Android account picker (ALL device accounts)
 *   2. Returns ID token directly (no browser needed)
 *   3. Sends ID token to server for verification
 *   4. Server returns JWT tokens
 *   5. Navigate to /api/auth/app-login to set cookies
 *   6. User is logged in ✅
 *
 * WEB FLOW:
 *   Standard OAuth redirect → callback → cookies → redirect back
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
  const [native, setNative] = useState(false);

  // Detect native app on mount
  useEffect(() => {
    if (isNativeApp()) {
      setNative(true);
      return;
    }
    // Retry after bridge injection delay
    const timer = setTimeout(() => {
      if (isNativeApp()) setNative(true);
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  const handleClick = useCallback(async () => {
    setLoading(true);
    setError(null);

    // Re-check at click time
    const isNative = native || isNativeApp();

    if (isNative) {
      // ── NATIVE: Use Google Sign-In SDK ──
      try {
        const { GoogleAuth } = await import("@codetrix-studio/capacitor-google-auth");
        
        // Initialize (required before signIn)
        await GoogleAuth.initialize({
          clientId: "934055400192-pnf0fb1q8lr4bprens9j8oh2b9ah4rok.apps.googleusercontent.com",
          scopes: ["profile", "email"],
          grantOfflineAccess: false,
        });

        // Show native account picker
        const result = await GoogleAuth.signIn();
        
        console.log("[GoogleSignIn] Native sign-in result:", result.email);

        // The ID token is in result.authentication.idToken
        const idToken = result.authentication?.idToken;
        if (!idToken) {
          setError("Sign-in failed. Please try again.");
          setLoading(false);
          return;
        }

        // Send ID token to our server
        const res = await fetch("/api/auth/google/native-callback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        });
        const body = await res.json();

        if (!body.success) {
          setError(body.error?.message || "Sign-in failed.");
          setLoading(false);
          return;
        }

        // Navigate to app-login to set cookies (200 OK + JS redirect)
        const { accessToken, refreshToken, nextPath: serverNextPath } = body.data;
        window.location.href = `/api/auth/app-login?accessToken=${encodeURIComponent(accessToken)}&refreshToken=${encodeURIComponent(refreshToken)}&next=${encodeURIComponent(serverNextPath || nextPath)}`;
        return;

      } catch (nativeErr: any) {
        console.warn("[GoogleSignIn] Native sign-in failed, falling back to OAuth:", nativeErr);
        
        // If user cancelled, don't show error
        if (nativeErr?.message?.includes("cancel") || nativeErr?.message?.includes("Cancel")) {
          setLoading(false);
          return;
        }

        // Fall back to Chrome Custom Tab OAuth flow
        try {
          await fallbackToOAuth(nextPath);
          return;
        } catch {
          setError("Could not start Google Sign-In. Please try again.");
          setLoading(false);
          return;
        }
      }
    } else {
      // ── WEB: Standard OAuth redirect ──
      try {
        const res = await fetch("/api/auth/google-client-id");
        const body = await res.json();

        if (!body.success || !body.data?.clientId) {
          setError("Google Sign-In is not configured.");
          setLoading(false);
          return;
        }

        const params = new URLSearchParams({
          client_id: body.data.clientId,
          redirect_uri: body.data.redirectUri,
          response_type: "code",
          scope: "openid email profile",
          state: nextPath,
          access_type: "online",
          prompt: "select_account",
        });

        window.location.assign(
          `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
        );
      } catch {
        setError("Could not start Google Sign-In. Please try again.");
        setLoading(false);
      }
    }
  }, [nextPath, native]);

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

/**
 * Fallback: Open Chrome Custom Tab with OAuth flow.
 * Used when native Google Sign-In SDK is not available.
 */
async function fallbackToOAuth(nextPath: string) {
  const res = await fetch("/api/auth/google-client-id");
  const body = await res.json();

  if (!body.success || !body.data?.clientId) {
    throw new Error("Not configured");
  }

  // Generate session ID for polling
  const sessionId = crypto.randomUUID?.() || 
    Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");

  const stateParam = `app:${sessionId}:${nextPath}`;
  const params = new URLSearchParams({
    client_id: body.data.clientId,
    redirect_uri: body.data.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: stateParam,
    access_type: "online",
    prompt: "select_account",
  });

  const targetUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;

  try {
    const { Browser } = await import("@capacitor/browser");
    await Browser.open({ url: targetUrl });

    // Start polling
    const interval = setInterval(async () => {
      try {
        const pollRes = await fetch(`/api/auth/poll-session?sessionId=${sessionId}`);
        const pollData = await pollRes.json();
        if (pollData.success && pollData.data?.ready) {
          clearInterval(interval);
          try { const { Browser: B } = await import("@capacitor/browser"); await B.close(); } catch {}
          window.location.href = `/api/auth/claim-session?sessionId=${encodeURIComponent(sessionId)}&next=${encodeURIComponent(nextPath)}`;
        }
      } catch {}
    }, 2000);

    // Timeout after 5 minutes
    setTimeout(() => clearInterval(interval), 5 * 60 * 1000);
  } catch {
    window.location.assign(targetUrl);
  }
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden className="shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      <path fill="none" d="M0 0h48v48H0z" />
    </svg>
  );
}
