import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Sparkles } from "lucide-react";

import { getCurrentUser, isAdminOrMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { GreetingsManager } from "@/components/admin/greetings-manager";

export const metadata = { title: "Greetings" };

export default async function GreetingsAdminPage() {
  if (!(await isAdminOrMarketing(await getCurrentUser()))) notFound();

  const [greetings, config] = await Promise.all([
    db.greetingTemplate.findMany({
      orderBy: [{ timeSlot: "asc" }, { priority: "desc" }],
    }),
    db.siteConfig.findUnique({
      where: { id: "global" },
      select: { greetingEnabled: true },
    }),
  ]);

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
        <Sparkles aria-hidden className="size-5 text-primary" />
        <h1 className="text-xl font-bold tracking-tight">Greetings</h1>
      </div>

      <GreetingsManager
        greetingEnabled={config?.greetingEnabled ?? true}
        initial={greetings.map((g) => ({
          id: g.id,
          timeSlot: g.timeSlot,
          text: g.text,
          subtext: g.subtext,
          emoji: g.emoji,
          active: g.active,
          priority: g.priority,
        }))}
      />
    </div>
  );
}
