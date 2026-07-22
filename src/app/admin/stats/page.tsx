import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Users,
  Package,
  IndianRupee,
  MessagesSquare,
  Heart,
  Flag,
  Building2,
  BadgeCheck,
  TrendingUp,
  UserPlus,
  Tag,
  PartyPopper,
  Share2,
  type LucideIcon,
} from "lucide-react";

import { getCurrentUser, isAdmin } from "@/lib/auth/session";
import { getMarketplaceStats, type ActivityKind } from "@/lib/stats";
import { formatPrice, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PdfDownloadButton } from "@/components/admin/pdf-download-button";

const ACTIVITY_ICON: Record<ActivityKind, LucideIcon> = {
  SIGNUP: UserPlus,
  LISTING: Tag,
  SALE: PartyPopper,
  REPORT: Flag,
};

export const metadata = { title: "Stats" };
export const dynamic = "force-dynamic";

function Tile({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof Users;
  label: string;
  value: string | number;
  sub?: string;
}) {
  return (
    <div className="rounded-xl border border-border/70 bg-card p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon aria-hidden className="size-4" />
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p className="mt-1.5 text-2xl font-bold tabular-nums">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

export default async function AdminStatsPage() {
  if (!isAdmin(await getCurrentUser())) notFound();

  const s = await getMarketplaceStats();
  const maxSignup = Math.max(1, ...s.signups14d.map((d) => d.count));
  const maxCatCount = Math.max(1, ...s.byCategory.map((c) => c.count));

  return (
    <div id="stats-dashboard" className="mx-auto w-full max-w-4xl px-4 py-6 md:px-6 bg-background">
      <Link
        href="/admin"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" /> Admin
      </Link>
      <div className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp aria-hidden className="size-5 text-primary" />
          <h1 className="text-xl font-bold tracking-tight">Marketplace stats</h1>
        </div>
        <PdfDownloadButton targetId="stats-dashboard" filename="Marketplace_Stats.pdf" />
      </div>

      {/* Headline tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <Tile
          icon={Users}
          label="Students"
          value={s.totals.users}
          sub={`+${s.newUsers7d} this week`}
        />
        <Tile
          icon={BadgeCheck}
          label="Verified"
          value={s.totals.verifiedUsers}
          sub={`${s.totals.users - s.totals.verifiedUsers} unverified`}
        />
        <Tile
          icon={Package}
          label="Listings"
          value={s.totals.items}
          sub={`+${s.newItems7d} this week`}
        />
        <Tile
          icon={IndianRupee}
          label="Sold value"
          value={formatPrice(s.soldValuePaise)}
          sub={`${s.totals.soldItems} items sold`}
        />
        <Tile icon={Package} label="Active" value={s.totals.activeItems} />
        <Tile icon={Package} label="Reserved" value={s.totals.reservedItems} />
        <Tile
          icon={MessagesSquare}
          label="Messages"
          value={s.totals.messages}
          sub={`${s.totals.conversations} chats`}
        />
        <Tile icon={Heart} label="Favorites" value={s.totals.favorites} />
        <Tile icon={Share2} label="Items shared" value={s.totals.shares} />
        <Tile icon={Building2} label="Campuses" value={s.totals.campuses} />
        <Tile icon={Flag} label="Open reports" value={s.totals.openReports} />
      </div>

      {/* Recent activity feed — everything happening, newest first */}
      <section className="mt-8">
        <h2 className="mb-3 text-base font-semibold">Recent activity</h2>
        {s.recentActivity.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
            No activity yet.
          </p>
        ) : (
          <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70">
            {s.recentActivity.map((e, i) => {
              const Icon = ACTIVITY_ICON[e.kind];
              const row = (
                <div className="flex items-center gap-3 px-4 py-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Icon aria-hidden className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm">{e.text}</span>
                  <span
                    suppressHydrationWarning
                    className="shrink-0 text-xs text-muted-foreground"
                  >
                    {timeAgo(e.at)}
                  </span>
                </div>
              );
              return (
                <li key={`${e.kind}-${i}`}>
                  {e.href ? (
                    <Link
                      href={e.href}
                      className="block outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
                    >
                      {row}
                    </Link>
                  ) : (
                    row
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Top listings + top sellers */}
      <section className="mt-8 grid gap-4 md:grid-cols-2">
        <div>
          <h2 className="mb-3 text-base font-semibold">Most-saved listings</h2>
          {s.topItems.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
              No favorites yet.
            </p>
          ) : (
            <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70">
              {s.topItems.map((it) => (
                <li key={it.id}>
                  <Link
                    href={`/items/${it.id}`}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
                  >
                    <span className="min-w-0 flex-1 truncate">{it.title}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                      <Heart aria-hidden className="size-3.5" /> {it.favorites}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h2 className="mb-3 text-base font-semibold">Top sellers</h2>
          {s.topSellers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
              No sales yet.
            </p>
          ) : (
            <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70">
              {s.topSellers.map((u) => (
                <li key={u.id}>
                  <Link
                    href={`/users/${u.id}`}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
                  >
                    <span className="min-w-0 flex-1 truncate">{u.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {u.sold} sold
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Signups trend (last 14 days) */}
      <section className="mt-8">
        <h2 className="mb-3 text-base font-semibold">Signups · last 14 days</h2>
        {s.signups14d.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
            No signups yet.
          </p>
        ) : (
          <div className="flex items-end gap-1.5 rounded-xl border border-border/70 p-4">
            {s.signups14d.map((d) => (
              <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[0.625rem] tabular-nums text-muted-foreground">
                  {d.count}
                </span>
                <div
                  className="w-full rounded-t bg-primary"
                  style={{ height: `${Math.max(4, (d.count / maxSignup) * 80)}px` }}
                  title={`${d.date}: ${d.count}`}
                />
                <span className="text-[0.5rem] text-muted-foreground">
                  {d.date.slice(5)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Per-campus */}
      <section className="mt-8">
        <h2 className="mb-3 text-base font-semibold">By campus</h2>
        <div className="overflow-hidden rounded-xl border border-border/70">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">Campus</th>
                <th className="px-4 py-2 text-right font-medium">Students</th>
                <th className="px-4 py-2 text-right font-medium">Listings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {s.byCampus.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-2 font-medium">{c.name}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{c.users}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{c.items}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Per-category */}
      <section className="mt-8">
        <h2 className="mb-3 text-base font-semibold">Listings by category</h2>
        {s.byCategory.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
            No listings yet.
          </p>
        ) : (
          <div className="space-y-2 rounded-xl border border-border/70 p-4">
            {s.byCategory.map((c) => (
              <div key={c.category} className="flex items-center gap-3">
                <span className="w-24 shrink-0 text-xs font-medium capitalize">
                  {c.category.toLowerCase()}
                </span>
                <div className="h-4 flex-1 overflow-hidden rounded bg-muted">
                  <div
                    className={cn("h-full rounded bg-primary")}
                    style={{ width: `${(c.count / maxCatCount) * 100}%` }}
                  />
                </div>
                <span className="w-8 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                  {c.count}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
