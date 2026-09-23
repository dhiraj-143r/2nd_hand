import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Users } from "lucide-react";

import { MarketingTeamForm } from "@/components/admin/marketing-team-form";
import { getCurrentUser, isAdmin } from "@/lib/auth/session";

export const metadata = { title: "Marketing Team" };

export default async function MarketingTeamPage() {
  // Only full admins can manage the marketing team — not marketing users themselves
  if (!isAdmin(await getCurrentUser())) notFound();

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 md:px-6">
      <Link
        href="/admin"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Admin
      </Link>
      <div className="mb-5 flex items-center gap-2">
        <Users aria-hidden className="size-5 text-primary" />
        <h1 className="text-xl font-bold tracking-tight">Marketing Team</h1>
      </div>

      <MarketingTeamForm />
    </div>
  );
}
