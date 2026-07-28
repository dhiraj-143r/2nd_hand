"use client";

import { WhatsappNudge } from "@/components/whatsapp-nudge";

/**
 * Client part of the homepage WhatsApp banner. The server component only
 * renders this when the user has no phone number. This handles the
 * localStorage-based dismiss and the phone input/save flow.
 *
 * Completely optional — dismiss with one tap, never shown again.
 */
export function WhatsappHomeBannerClient() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 md:px-6 md:pt-6">
      <WhatsappNudge
        variant="card"
        hook="⚡ Never miss a campus deal — enable free WhatsApp instant alerts"
        dismissKey="wa-nudge-home"
      />
    </div>
  );
}
