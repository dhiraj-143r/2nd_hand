import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { WhatsappHomeBannerClient } from "@/components/marketing/whatsapp-home-banner-client";

/**
 * Server component that checks if the logged-in user has a phone number.
 * If they don't, renders a gentle, **completely optional** and dismissible
 * WhatsApp nudge banner. Never shown to guests or users who already have
 * a number set.
 */
export async function WhatsappHomeBanner() {
  const user = await getCurrentUser();

  // Don't show for guests or users who already have a phone
  if (!user) return null;

  const profile = await db.user.findUnique({
    where: { id: user.id },
    select: { phone: true },
  });

  if (profile?.phone) return null;

  return <WhatsappHomeBannerClient />;
}
