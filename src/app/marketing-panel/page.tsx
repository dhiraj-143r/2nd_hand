import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  Megaphone,
  Palette,
  type LucideIcon,
} from "lucide-react";

import { getCurrentUser, isAdmin, isMarketing } from "@/lib/auth/session";

export const metadata = { title: "Marketing Panel" };

interface Tile {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
}

const tiles: Tile[] = [
  {
    href: "/admin/marketing",
    title: "Marketing",
    description: "Splash screen, announcements, deals, greetings and activity toasts.",
    icon: Palette,
  },
  {
    href: "/admin/broadcast",
    title: "Broadcast",
    description: "Send an announcement to students by campus and interest.",
    icon: Megaphone,
  },
];

export default async function MarketingPanelPage() {
  const user = await getCurrentUser();

  // Accessible by marketing team members and full admins
  if (!user) notFound();
  const hasAccess = isAdmin(user) || (await isMarketing(user));
  if (!hasAccess) notFound();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-6">
      <Link
        href="/profile"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Back to profile
      </Link>
      <div className="mb-5 flex items-center gap-2">
        <Megaphone aria-hidden className="size-5 text-primary" />
        <h1 className="text-xl font-bold tracking-tight">Marketing Panel</h1>
      </div>

      <ul className="space-y-3">
        {tiles.map((tile) => (
          <li key={tile.href}>
            <Link
              href={tile.href}
              className="flex items-center gap-4 rounded-xl border border-border/70 p-4 transition-colors hover:bg-muted/50"
            >
              <span className="grid size-11 shrink-0 place-content-center rounded-lg bg-primary/10 text-primary">
                <tile.icon aria-hidden className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-semibold">{tile.title}</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {tile.description}
                </p>
              </div>
              <ChevronRight
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
