import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/session";
import { SellForm } from "@/components/sell/sell-form";
import { CampusVerification } from "@/components/sell/campus-verification";
import { IdCardVerification } from "@/components/sell/id-card-verification";
import { db } from "@/lib/db";

export const metadata: Metadata = {
  title: "Sell an item · FARZii",
  description: "List something for sale to students on your campus.",
};

export default async function SellPage() {
  // Middleware already gates /sell; this is the authoritative re-check.
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/sell");

  // If user has no campus, redirect to the campus picker.
  if (!user.campusId) redirect("/select-campus?next=/sell");

  // Check if this campus requires verification to sell.
  if (!user.campusVerified) {
    const campus = await db.campus.findUnique({
      where: { id: user.campusId },
      select: {
        requireVerificationToSell: true,
        verificationMode: true,
        name: true,
        emailDomains: true,
      },
    });

    if (campus?.requireVerificationToSell) {
      if (campus.verificationMode === "ID_CARD") {
        // ID card verification — check for existing request status.
        const existingRequest =
          await db.campusVerificationRequest.findUnique({
            where: {
              userId_campusId: {
                userId: user.id,
                campusId: user.campusId,
              },
            },
            select: { status: true, rejectionReason: true },
          });

        return (
          <IdCardVerification
            campusName={campus.name}
            existingStatus={existingRequest?.status ?? null}
            rejectionReason={existingRequest?.rejectionReason ?? null}
          />
        );
      }

      // Default: email OTP verification.
      return (
        <CampusVerification
          campusName={campus.name}
          emailDomains={campus.emailDomains}
        />
      );
    }
  }

  // Fetch the seller's phone to decide whether to show the WhatsApp nudge.
  const sellerProfile = await db.user.findUnique({
    where: { id: user.id },
    select: { phone: true },
  });

  return (
    <SellForm
      seller={{ name: user.name, hostel: user.hostel }}
      sellerPhone={sellerProfile?.phone}
    />
  );
}

