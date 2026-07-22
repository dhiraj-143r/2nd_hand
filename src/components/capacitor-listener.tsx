"use client";

import { useEffect } from "react";
import { App as CapacitorApp } from "@capacitor/app";
import { Browser } from "@capacitor/browser";

/**
 * Headless component that handles Capacitor deep-link events.
 *
 * THE KEY INSIGHT:
 * WebView `fetch()` does NOT reliably persist `Set-Cookie` headers.
 * So instead of calling `fetch("/api/auth/set-cookies")`, we NAVIGATE
 * the WebView to `/api/auth/app-login?tokens=...`. Navigation responses
 * DO persist cookies in every WebView.
 *
 * Flow:
 *   1. User taps Google Sign-In → Browser.open() opens Chrome Custom Tab
 *   2. Google OAuth → server redirects to farzii://login?tokens=...
 *   3. Android resolves farzii:// → fires appUrlOpen event HERE
 *   4. We close the Custom Tab
 *   5. We navigate the WebView to /api/auth/app-login?tokens=...&next=...
 *   6. That endpoint sets HttpOnly cookies and redirects to the app
 *   7. User is logged in ✅
 */
export function CapacitorListener() {
  useEffect(() => {
    if (typeof window === "undefined" || !(window as any).Capacitor) return;

    const processUrl = async (url: string) => {
      if (!url) return;

      console.log("[CapacitorListener] Processing URL:", url);

      // ── 1. Handle farzii://login (Google OAuth handoff) ──
      if (url.startsWith("farzii://login")) {
        // Close the Chrome Custom Tab immediately
        try { await Browser.close(); } catch {}

        try {
          // Parse tokens from the URL
          const queryString = url.split("?")[1] || "";
          const params = new URLSearchParams(queryString);
          const accessToken = params.get("accessToken");
          const refreshToken = params.get("refreshToken");
          const nextPath = params.get("next") || "/";

          if (accessToken && refreshToken) {
            console.log("[CapacitorListener] Navigating to app-login to set cookies...");

            // CRITICAL: Use navigation (NOT fetch) to set cookies.
            // WebView's cookie jar processes Set-Cookie on navigations
            // but NOT on fetch() responses.
            window.location.href = `/api/auth/app-login?accessToken=${encodeURIComponent(accessToken)}&refreshToken=${encodeURIComponent(refreshToken)}&next=${encodeURIComponent(nextPath)}`;
            return;
          } else {
            console.error("[CapacitorListener] Missing tokens in URL");
          }
        } catch (error) {
          console.error("[CapacitorListener] Error processing login URL:", error);
        }

        window.location.href = "/login?error=app_login_failed";
        return;
      }

      // ── 2. Handle any other farzii:// URL ──
      if (url.startsWith("farzii://")) {
        try { await Browser.close(); } catch {}
        const path = url.replace("farzii://", "/");
        window.location.href = path;
        return;
      }

      // ── 3. Handle HTTPS App Links (farzii.store/...) ──

      // Prevent duplicate processing
      const lastProcessedUrl = sessionStorage.getItem("last_app_url");
      if (lastProcessedUrl === url) return;
      sessionStorage.setItem("last_app_url", url);

      // Don't intercept the Google OAuth callback (Custom Tab handles it)
      if (url.includes("/api/auth/google/callback")) {
        console.log("[CapacitorListener] Ignoring OAuth callback");
        return;
      }

      try { await Browser.close(); } catch {}

      try {
        const parsed = new URL(url);
        window.location.href = parsed.pathname + parsed.search + parsed.hash;
      } catch {
        window.location.href = url;
      }
    };

    // Listen for deep links fired while app is running
    const listenerHandle = CapacitorApp.addListener("appUrlOpen", (event) => {
      processUrl(event.url);
    });

    // ALSO check for a launch URL — handles the case where the
    // farzii:// intent brought the app from a cold start.
    // The appUrlOpen event might fire before the listener is ready,
    // so this catches URLs that were missed.
    CapacitorApp.getLaunchUrl().then((result) => {
      if (result?.url && result.url.startsWith("farzii://")) {
        console.log("[CapacitorListener] Found launch URL:", result.url);
        processUrl(result.url);
      }
    }).catch(() => {});

    return () => {
      listenerHandle.then((h) => h.remove()).catch(() => {});
    };
  }, []);

  return null;
}
