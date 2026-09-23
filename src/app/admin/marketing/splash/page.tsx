import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Rocket } from "lucide-react";

import { getCurrentUser, isAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { SplashConfigForm } from "@/components/admin/splash-config-form";

export const metadata = { title: "Splash Screen" };

export default async function SplashAdminPage() {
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
        <Rocket aria-hidden className="size-5 text-primary" />
        <h1 className="text-xl font-bold tracking-tight">Splash Screen</h1>
      </div>

      <SplashConfigForm
        initial={{
          splashEnabled: config.splashEnabled,
          splashLogoUrl: config.splashLogoUrl,
          splashTagline: config.splashTagline,
          splashBgColor: config.splashBgColor,
          splashAccentColor: config.splashAccentColor,
          splashDurationMs: config.splashDurationMs,
          splashAnimation: config.splashAnimation,
        }}
      />
    </div>
  );
}
