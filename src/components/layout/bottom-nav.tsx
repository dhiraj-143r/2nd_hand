"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  LayoutGrid,
  MessageCircle,
  Plus,
  User,
  type LucideIcon,
} from "lucide-react";

import { UnreadCountBadge } from "@/components/layout/nav-badges";
import { cn } from "@/lib/utils";

type Tab = {
  href: string;
  label: string;
  icon: LucideIcon;
};

const leftTabs: Tab[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/browse", label: "Browse", icon: LayoutGrid },
];

const rightTabs: Tab[] = [
  { href: "/chats", label: "Chats", icon: MessageCircle },
  { href: "/profile", label: "Profile", icon: User },
];

function NavTab({ tab, active }: { tab: Tab; active: boolean }) {
  const Icon = tab.icon;
  return (
    <Link
      href={tab.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-full flex-1 flex-col items-center justify-center gap-0.5 rounded-md text-[0.6875rem] font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
        active
          ? "text-primary"
          : "text-muted-foreground hover:text-foreground active:text-foreground"
      )}
    >
      <span className="relative">
        <Icon
          aria-hidden
          className="size-5"
          strokeWidth={active ? 2.4 : 2}
        />
        {tab.href === "/chats" && <UnreadCountBadge kind="chats" />}
      </span>
      {tab.label}
    </Link>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden"
    >
      <div className="mx-auto flex h-16 max-w-md items-stretch px-2">
        {leftTabs.map((tab) => (
          <NavTab key={tab.href} tab={tab} active={isActive(tab.href)} />
        ))}

        {/* Center: elevated Sell action */}
        <div className="relative flex flex-1 items-center justify-center">
          <Link
            href="/sell"
            aria-label="Sell an item"
            className="absolute -top-5 flex size-13 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 outline-none ring-4 ring-background transition-transform hover:scale-105 focus-visible:ring-ring/60 active:scale-95"
          >
            <Plus aria-hidden className="size-6" strokeWidth={2.4} />
          </Link>
          <span
            aria-hidden
            className="mt-7 text-[0.6875rem] font-medium text-muted-foreground"
          >
            Sell
          </span>
        </div>

        {rightTabs.map((tab) => (
          <NavTab key={tab.href} tab={tab} active={isActive(tab.href)} />
        ))}
      </div>
    </nav>
  );
}
