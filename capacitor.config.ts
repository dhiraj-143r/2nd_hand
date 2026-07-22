import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.farzii.app",
  appName: "FARZii",
  webDir: "out", // unused since we load from URL, but required by Capacitor
  server: {
    // Load the live production site — every web deploy is instant in the app.
    url: "https://www.farzii.store",
    // Use HTTPS scheme so cookies (HttpOnly, Secure, SameSite=Lax) work
    // identically to the browser. Without this, the WebView defaults to
    // capacitor:// which breaks cookie security attributes.
    androidScheme: "https",
    // Only allow navigation within our own domain inside the WebView.
    // Google OAuth URLs are intentionally NOT listed here — they must
    // open in Chrome Custom Tabs (via Browser.open()), not the WebView.
    // Google blocks OAuth from embedded WebViews with ERR_DISALLOWED_URL_SCHEME.
    allowNavigation: [
      "www.farzii.store",
      "farzii.store",
    ],
  },
  android: {
    // Allow mixed content only if needed (we don't — everything is HTTPS)
    allowMixedContent: false,
    // Append the app's User-Agent so the server can detect native app requests
    appendUserAgent: "FARZii-Android",
    // Background color shown before the WebView renders (brand dark)
    backgroundColor: "#09090b",
    // Build output path
    path: "android",
  },
  plugins: {
    SplashScreen: {
      // Keep splash visible until the web app signals it's ready
      launchAutoHide: true,
      launchShowDuration: 2000,
      backgroundColor: "#09090b",
      androidScaleType: "CENTER_CROP",
      showSpinner: true,
      spinnerColor: "#22c55e",
    },
    StatusBar: {
      // Blend the status bar with the app's dark header
      style: "LIGHT", // Light text for dark background
      backgroundColor: "#09090b",
      overlaysWebView: false,
    },
    PushNotifications: {
      // Present notifications while app is in foreground
      presentationOptions: ["badge", "sound", "alert"],
    },
    GoogleAuth: {
      // Web client ID — used to request an ID token for server verification.
      // The Android client ID is NOT needed here — Google resolves it via
      // the app's package name + SHA-1 fingerprint registered in Cloud Console.
      scopes: ["profile", "email"],
      serverClientId: "934055400192-pnf0fb1q8lr4bprens9j8oh2b9ah4rok.apps.googleusercontent.com",
      forceCodeForRefreshToken: false,
    },
  },
};

export default config;
