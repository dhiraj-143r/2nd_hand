import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Palette } from "lucide-react";

import { getCurrentUser, isAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { CategoryConfigForm } from "@/components/admin/category-config-form";

export const metadata = { title: "Category Icons" };

export default async function CategoryAdminPage() {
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
        <Palette aria-hidden className="size-5 text-primary" />
        <h1 className="text-xl font-bold tracking-tight">Category Icons</h1>
      </div>

      <CategoryConfigForm
        initial={{
          categoryAnimEnabled: config.categoryAnimEnabled,
          categoryAnimStyle: config.categoryAnimStyle,
          categoryColors: config.categoryColors as Record<string, string> | null,
        }}
      />
    </div>
  );
}
