import { notFound } from "next/navigation";
import { BadgeCheck, Crown } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ItemCard, type ItemStatus } from "@/components/items/item-card";
import { db } from "@/lib/db";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function memberSince(date: Date): string {
  return date.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

async function getPublicProfile(id: string) {
  const user = await db.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      hostel: true,
      bio: true,
      avatarUrl: true,
      emailVerified: true,
      campusRoleTitle: true,
      createdAt: true,
      items: {
        where: { status: { in: ["ACTIVE", "RESERVED"] } },
        orderBy: { createdAt: "desc" },
        include: {
          images: { orderBy: { position: "asc" }, take: 1 },
          _count: { select: { favorites: true } },
        },
      },
      _count: {
        select: { items: { where: { status: "SOLD" } } },
      },
    },
  });
  if (!user) return null;

  return { user };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await db.user.findUnique({ where: { id }, select: { name: true } });
  return { title: user ? `${user.name}'s profile` : "Profile" };
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getPublicProfile(id);
  if (!profile) notFound();
  const { user } = profile;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 md:px-6">
      {/* Header */}
      <section className="flex items-start gap-4">
        <Avatar className="size-16 md:size-20">
          {user.avatarUrl ? <AvatarImage src={user.avatarUrl} alt="" /> : null}
          <AvatarFallback className="bg-primary/10 text-xl font-bold text-primary">
            {initials(user.name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-1.5 text-xl font-bold tracking-tight">
            <span className="truncate">{user.name}</span>
            {user.emailVerified && (
              <BadgeCheck
                aria-label="Verified student"
                className="size-5 shrink-0 text-primary"
              />
            )}
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {user.hostel ? `${user.hostel} · ` : ""}
            Member since {memberSince(user.createdAt)}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="text-muted-foreground">
              {user._count.items} sold · {user.items.length} live
            </span>
          </div>
          {user.bio && (
            <p className="mt-2 text-sm whitespace-pre-wrap text-foreground/90">
              {user.bio}
            </p>
          )}

          {user.campusRoleTitle && (
            <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-amber-500/20 bg-gradient-to-br from-zinc-900 to-zinc-950 p-4 shadow-xl">
              <div className="mb-1 rounded-full bg-amber-500/10 p-2">
                <Crown className="size-6 text-amber-500" />
              </div>
              <p className="text-center font-bold tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-yellow-600 uppercase">
                {user.campusRoleTitle}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Active listings */}
      <section className="mt-8">
        <h2 className="mb-3 text-base font-semibold">
          Listings ({user.items.length})
        </h2>
        {user.items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
            No live listings right now.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
            {user.items.map((item) => (
              <ItemCard
                key={item.id}
                id={item.id}
                title={item.title}
                price={item.price}
                imageUrl={
                  item.images[0]?.url ??
                  `https://picsum.photos/seed/${item.id}/800/600`
                }
                condition={item.condition}
                createdAt={item.createdAt}
                // Query filters to ACTIVE | RESERVED, which TS can't infer.
                status={item.status as ItemStatus}
                favoriteCount={item._count.favorites}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
