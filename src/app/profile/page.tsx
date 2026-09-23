import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Bell,
  ChevronRight,
  Heart,
  Megaphone,
  MessageCircle,
  MessageSquareHeart,
  Package,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

import { LogoutButton } from "@/components/profile/logout-button";
import { ProfileForm } from "@/components/profile/profile-form";
import { getCurrentUser, isAdmin, isMarketing } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata = { title: "Your profile" };

function QuickLink({
  href,
  icon: Icon,
  label,
  detail,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  detail?: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-xl border border-border/70 px-4 py-3 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon aria-hidden className="size-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{label}</span>
        {detail && (
          <span className="block text-xs text-muted-foreground">{detail}</span>
        )}
      </span>
      <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
    </Link>
  );
}

export default async function ProfilePage() {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) redirect("/login?next=/profile");

  const [user, liveCount] = await Promise.all([
    db.user.findUnique({
      where: { id: sessionUser.id },
      select: {
        id: true,
        email: true,
        name: true,
        hostel: true,
        bio: true,
        avatarUrl: true,
        phone: true,
        whatsappOptIn: true,
        alertCategories: true,
        role: true,
        createdAt: true,
      },
    }),
    db.item.count({
      where: { sellerId: sessionUser.id, status: { in: ["ACTIVE", "RESERVED"] } },
    }),
  ]);
  if (!user) redirect("/login");

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 md:px-6">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight">Your profile</h1>
        <LogoutButton />
      </div>
      <p className="mb-5 text-sm text-muted-foreground">
        {user.email} ·{" "}
        <Link
          href={`/users/${user.id}`}
          className="text-primary underline-offset-2 hover:underline"
        >
          View public profile
        </Link>
      </p>

      {/* Quick stats + destinations */}
      <div className="grid gap-2.5 sm:grid-cols-2">
        <QuickLink
          href="/my-listings"
          icon={Package}
          label="My listings"
          detail={`${liveCount} live`}
        />
        <QuickLink
          href="/favorites"
          icon={Heart}
          label="Favorites"
          detail="Items you saved"
        />
        <QuickLink href="/chats" icon={MessageCircle} label="Chats" />
        <QuickLink href="/notifications" icon={Bell} label="Notifications" />
        <QuickLink
          href="/feedback"
          icon={MessageSquareHeart}
          label="Send feedback"
          detail="Ideas or bugs — help us improve"
        />
        {isAdmin(user) && (
          <QuickLink
            href="/admin"
            icon={ShieldCheck}
            label="Admin"
            detail="Campuses, moderation & broadcasts"
          />
        )}
        {!isAdmin(user) && (await isMarketing(user)) && (
          <QuickLink
            href="/marketing-panel"
            icon={Megaphone}
            label="Marketing Panel"
            detail="Marketing & broadcast tools"
          />
        )}
      </div>

      {/* Edit form */}
      <h2 className="mt-8 mb-3 text-base font-semibold">Edit profile</h2>
      <ProfileForm
        initial={{
          name: user.name,
          hostel: user.hostel ?? "",
          bio: user.bio ?? "",
          avatarUrl: user.avatarUrl,
          phone: user.phone ?? "",
          whatsappOptIn: user.whatsappOptIn,
          alertCategories: user.alertCategories,
        }}
      />
    </div>
  );
}
