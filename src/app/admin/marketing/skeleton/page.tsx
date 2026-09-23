import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Layers } from "lucide-react";

import { getCurrentUser, isAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { SkeletonConfigForm } from "@/components/admin/skeleton-config-form";

export const metadata = { title: "Skeleton Loading" };

export default async function SkeletonAdminPage() {
  if (!(await isAdminOrMarketing(await getCurrentUser()))) notFound();

  let config = await db.siteConfig.findUnique({ where: { id: "global" } });
  if (!config) {
    config = await db.siteConfig.create({ data: { id: "global" } });
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 md:px-6">
      <Link
        href="/admin/marketing"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Marketing
      </Link>
      <div className="mb-5 flex items-center gap-2">
        <Layers aria-hidden className="size-5 text-primary" />
        <h1 className="text-xl font-bold tracking-tight">Skeleton Loading</h1>
      </div>

      <SkeletonConfigForm
        initial={{
          shimmerEnabled: config.shimmerEnabled,
          shimmerSpeed: config.shimmerSpeed,
          shimmerStyle: config.shimmerStyle,
        }}
      />
    </div>
  );
}
