"use client";

import { useEffect, useRef } from "react";

/**
 * Headless component that handles push notification registration on Android.
 *
 * Flow:
 *   1. Wait for Capacitor bridge to be ready
 *   2. Create a notification channel (required on Android 8+)
 *   3. Request notification permission (Android 13+ requires explicit ask)
 *   4. Register for push notifications via FCM
 *   5. Send the FCM token to our server at /api/push-token
 *   6. Listen for incoming notifications and handle deep-links
 *
 * This runs on every app load. The `registered` ref prevents double-setup
 * within the same React lifecycle.
 */
export function PushRegistration() {
  const registered = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (registered.current) return;

    // Wait for Capacitor to be fully ready before touching native plugins.
    // On cold starts the bridge can take a moment to inject.
    const waitForCapacitor = () => {
      return new Promise<boolean>((resolve) => {
        // Already available
        if ((window as any).Capacitor?.isNativePlatform?.()) {
          resolve(true);
          return;
        }
        // Retry up to 3 seconds
        let elapsed = 0;
        const interval = setInterval(() => {
          elapsed += 200;
          if ((window as any).Capacitor?.isNativePlatform?.()) {
            clearInterval(interval);
            resolve(true);
          } else if (elapsed >= 3000) {
            clearInterval(interval);
            resolve(false);
          }
        }, 200);
      });
    };

    const setupPush = async () => {
      const isNative = await waitForCapacitor();
      if (!isNative) return;

      registered.current = true;

      try {
        // Dynamic import to avoid bundling Capacitor plugins in web builds
        const { PushNotifications } = await import("@capacitor/push-notifications");

        // ── Step 1: Create notification channel (required on Android 8+) ──
        // Without a channel, notifications are silently dropped on modern Android.
        try {
          await PushNotifications.createChannel({
            id: "farzii_default",
            name: "FARZii Notifications",
            description: "Messages, listings, and updates from FARZii",
            importance: 5, // MAX — shows heads-up notification
            visibility: 1, // PUBLIC
            sound: "default",
            vibration: true,
            lights: true,
          });
          console.log("[push] Notification channel created");
        } catch (channelErr) {
          // createChannel may not exist on older Capacitor versions — that's ok
          console.log("[push] Channel creation skipped:", channelErr);
        }

        // ── Step 2: Request notification permission ──
        // On Android 13+ (API 33), this triggers the system popup.
        // On older versions, permission is granted at install time.
        let permStatus = await PushNotifications.checkPermissions();
        console.log("[push] Current permission status:", permStatus.receive);

        if (permStatus.receive === "prompt" || permStatus.receive === "prompt-with-rationale") {
          // Small delay to let the app render first — showing the permission
          // popup immediately on a blank screen feels jarring.
          await new Promise((r) => setTimeout(r, 1500));
          permStatus = await PushNotifications.requestPermissions();
          console.log("[push] Permission after request:", permStatus.receive);
        }

        if (permStatus.receive !== "granted") {
          console.log("[push] Permission not granted, skipping registration");
          return;
        }

        // ── Step 3: Register with FCM ──
        await PushNotifications.register();

        // ── Step 4: Listen for the registration token ──
        await PushNotifications.addListener("registration", async (token) => {
          console.log("[push] FCM token received:", token.value.slice(0, 20) + "...");

          // Send token to our server
          try {
            await fetch("/api/push-token", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                token: token.value,
                platform: "android",
              }),
            });
            console.log("[push] Token registered with server");
          } catch (err) {
            console.error("[push] Failed to register token:", err);
          }
        });

        // Handle registration errors
        await PushNotifications.addListener("registrationError", (err) => {
          console.error("[push] Registration failed:", err.error);
        });

        // Handle incoming notifications when app is in foreground
        await PushNotifications.addListener(
          "pushNotificationReceived",
          (notification) => {
            console.log("[push] Received in foreground:", notification.title);
          }
        );

        // Handle notification tap (user clicked the notification)
        await PushNotifications.addListener(
          "pushNotificationActionPerformed",
          (action) => {
            console.log("[push] Notification tapped:", action.notification.data);
            const data = action.notification.data;

            if (data?.type === "NEW_MESSAGE" && data?.conversationId) {
              window.location.href = `/chats/${data.conversationId}`;
            } else if (data?.type === "ITEM_FAVORITED" && data?.itemId) {
              window.location.href = `/items/${data.itemId}`;
            } else if (data?.type === "BROADCAST" && data?.url) {
              window.location.href = data.url;
            } else {
              window.location.href = "/notifications";
            }
          }
        );

        console.log("[push] Setup complete ✅");
      } catch (err) {
        console.error("[push] Setup failed:", err);
      }
    };

    setupPush();
  }, []);

  return null;
}
