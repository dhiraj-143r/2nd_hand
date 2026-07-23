"use client";

import { useState, useEffect } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Smart APK download button:
 *  - Hidden when already running inside the native Capacitor app
 *  - Shows on mobile browsers and desktop (users might want to share)
 *  - Links directly to the static APK file (most reliable approach)
 *  - Fires a background tracking request on click
 */
export function AppDownloadButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // If we're already inside the native app, don't show the download button
    const isNative =
      typeof window !== "undefined" && !!(window as any).Capacitor?.isNativePlatform?.();
    setVisible(!isNative);
  }, []);

  if (!visible) return null;

  const handleClick = () => {
    // Fire-and-forget tracking request
    fetch("/api/download", { method: "POST" }).catch(() => {});
  };

  return (
    <Button
      variant="secondary"
      size="lg"
      className="h-11 px-6 text-base"
      render={<a href="/farzii.apk" download="farzii.apk" onClick={handleClick} />}
    >
      <Download className="mr-2 size-4" />
      Android App
    </Button>
  );
}
