import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/session";
import { SellForm } from "@/components/sell/sell-form";

export const metadata: Metadata = {
  title: "Sell an item · CampusKart",
  description: "List something for sale to students on your campus.",
};

export default async function SellPage() {
  // Middleware already gates /sell; this is the authoritative re-check.
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/sell");

  return <SellForm seller={{ name: user.name, hostel: user.hostel }} />;
}
