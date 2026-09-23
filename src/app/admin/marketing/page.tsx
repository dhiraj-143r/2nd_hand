import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Image,
  Layers,
  Megaphone,
  Moon,
  Palette,
  Rocket,
  Sparkles,
  Target,
  Waves,
} from "lucide-react";

import { getCurrentUser, isAdminOrMarketing } from "@/lib/auth/session";

export const metadata = { title: "Marketing" };

const tiles = [
  {
    href: "/admin/marketing/splash",
    title: "Splash Screen",
    description: "Logo, tagline, colors, animation style and duration.",
    icon: Rocket,
  },
  {
    href: "/admin/marketing/announcements",
    title: "Announcements",
    description: "Marquee ticker bar — create, schedule, and target by campus.",
    icon: Megaphone,
  },
  {
    href: "/admin/marketing/deal",
    title: "Deal of the Day",
    description: "Pick a featured item with countdown timer and glow badge.",
    icon: Target,
  },
  {
    href: "/admin/marketing/activity",
    title: "Activity Toasts",
    description: "Toggle live activity notifications, types, and frequency.",
    icon: Waves,
  },
  {
    href: "/admin/marketing/greetings",
    title: "Greetings",
    description: "Personalized homepage greetings by time of day.",
    icon: Sparkles,
  },
  {
    href: "/admin/marketing/categories",
    title: "Category Icons",
    description: "Animated icons, bounce effects, and per-category colors.",
    icon: Palette,
  },
  {
    href: "/admin/marketing/theme",
    title: "Theme Toggle",
    description: "Dark/light mode animation, visibility, and default theme.",
    icon: Moon,
  },
  {
    href: "/admin/marketing/skeleton",
    title: "Skeleton Loading",
    description: "Shimmer placeholders — speed, style, and enable/disable.",
    icon: Layers,
  },
  {
    href: "/admin/marketing/media",
    title: "Promo Banners",
    description: "Upload images & videos for the homepage carousel. Users can skip.",
    icon: Image,
  },
  {
    href: "/admin/marketing/bulletins",
    title: "Bulletins",
    description: "Publish announcements with images, links & notes. Sends push notifications.",
    icon: Megaphone,
  },
];

export default async function MarketingHubPage() {
  if (!(await isAdminOrMarketing(await getCurrentUser()))) notFound();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-6">
      <Link
        href="/admin"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Admin
      </Link>
      <div className="mb-5 flex items-center gap-2">
        <Bell aria-hidden className="size-5 text-primary" />
        <h1 className="text-xl font-bold tracking-tight">Marketing</h1>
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
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
