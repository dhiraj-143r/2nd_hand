import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/session";
import { SellForm } from "@/components/sell/sell-form";
import { CampusVerification } from "@/components/sell/campus-verification";
import { db } from "@/lib/db";

// Always read fresh data — admin can toggle requireVerificationToSell at any time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sell an item · CampusKart",
  description: "List something for sale to students on your campus.",
};

export default async function SellPage() {
  // Middleware already gates /sell; this is the authoritative re-check.
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/sell");

  // If user has no campus, redirect to the campus picker.
  if (!user.campusId) redirect("/select-campus?next=/sell");

  // Check if this campus requires college email verification to sell.
  let needsVerification = false;
  if (!user.campusVerified) {
    const campus = await db.campus.findUnique({
      where: { id: user.campusId },
      select: { requireVerificationToSell: true, name: true, emailDomains: true },
    });
    if (campus?.requireVerificationToSell) {
      needsVerification = true;
      return (
        <CampusVerification
          campusName={campus.name}
          emailDomains={campus.emailDomains}
        />
      );
    }
  }

  return <SellForm seller={{ name: user.name, hostel: user.hostel }} />;
}
