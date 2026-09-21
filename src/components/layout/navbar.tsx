import Link from "next/link";
import { Bell, Megaphone, MessageCircle, Plus, Search, User } from "lucide-react";

import { SearchForm } from "@/components/browse/search-form";
import { UnreadCountBadge, UnreadDot } from "@/components/layout/nav-badges";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

function Logo() {
  return (
    <Link
      href="/"
      className="flex shrink-0 items-center gap-1.5 rounded-md text-lg font-bold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      aria-label="FARZii home"
    >
      <span
        aria-hidden
        className="flex size-7 items-center justify-center rounded-lg bg-primary text-sm font-extrabold text-primary-foreground"
      >
        F
      </span>
      <span>
        FARZ<span className="text-primary">ii</span>
      </span>
    </Link>
  );
}

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <nav
        aria-label="Main"
        className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 md:h-16 md:gap-6 md:px-6"
      >
        <Logo />

        {/* Desktop search — submits to /browse?q=… */}
        <div className="relative hidden flex-1 justify-center md:flex">
          <SearchForm className="w-full max-w-md" />
        </div>

        {/* Mobile: push actions right */}
        <div className="flex-1 md:hidden" />

        {/* Mobile actions */}
        <div className="flex items-center gap-1 md:hidden">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Search"
            render={<Link href="/browse?focus=search" />}
          >
            <Search aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Announcements"
            render={<Link href="/announcements" />}
          >
            <Megaphone aria-hidden />
          </Button>
          <span className="relative">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              render={<Link href="/notifications" />}
            >
              <Bell aria-hidden />
            </Button>
            <UnreadDot kind="notifications" />
          </span>
          <ThemeToggle />
        </div>

        {/* Desktop actions */}
        <div className="hidden items-center gap-1.5 md:flex">
          <Button variant="ghost" render={<Link href="/browse" />}>
            Browse
          </Button>
          <Button render={<Link href="/sell" />}>
            <Plus aria-hidden data-icon="inline-start" />
            Sell
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Announcements"
            render={<Link href="/announcements" />}
          >
            <Megaphone aria-hidden />
          </Button>
          <span className="relative">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Chats"
              render={<Link href="/chats" />}
            >
              <MessageCircle aria-hidden />
            </Button>
            <UnreadCountBadge kind="chats" />
          </span>
          <span className="relative">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              render={<Link href="/notifications" />}
            >
              <Bell aria-hidden />
            </Button>
            <UnreadDot kind="notifications" />
          </span>
          <ThemeToggle />
          <Link
            href="/profile"
            aria-label="Profile"
            className="ml-1 flex size-8 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <User aria-hidden className="size-4" />
          </Link>
        </div>
      </nav>
    </header>
  );
}
