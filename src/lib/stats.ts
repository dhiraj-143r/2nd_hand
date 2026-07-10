/**
 * Admin marketplace statistics — aggregates computed from our own data.
 * All counts are cheap DB aggregates; the daily signup series uses a single
 * grouped raw query. Admin-only (called from the gated /admin/stats page).
 */
import { db } from "@/lib/db";

export interface DailyPoint {
  date: string; // YYYY-MM-DD
  count: number;
}

export interface CampusStat {
  id: string;
  name: string;
  users: number;
  items: number;
}

export interface CategoryStat {
  category: string;
  count: number;
}

export type ActivityKind =
  | "SIGNUP"
  | "LISTING"
  | "SALE"
  | "REPORT";

export interface ActivityEvent {
  kind: ActivityKind;
  at: string; // ISO
  text: string;
  href: string | null;
}

export interface TopItem {
  id: string;
  title: string;
  favorites: number;
  price: number;
}

export interface TopSeller {
  id: string;
  name: string;
  sold: number;
}

export interface MarketplaceStats {
  totals: {
    users: number;
    verifiedUsers: number;
    items: number;
    activeItems: number;
    soldItems: number;
    reservedItems: number;
    conversations: number;
    messages: number;
    favorites: number;
    openReports: number;
    campuses: number;
    shares: number;
  };
  soldValuePaise: number;
  newUsers7d: number;
  newItems7d: number;
  signups14d: DailyPoint[];
  byCampus: CampusStat[];
  byCategory: CategoryStat[];
  recentActivity: ActivityEvent[];
  topItems: TopItem[];
  topSellers: TopSeller[];
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

export async function getMarketplaceStats(): Promise<MarketplaceStats> {
  const since7 = daysAgo(7);

  const [
    users,
    verifiedUsers,
    items,
    activeItems,
    soldItems,
    reservedItems,
    conversations,
    messages,
    favorites,
    openReports,
    campusRows,
    newUsers7d,
    newItems7d,
    soldAgg,
    sharesAgg,
    byCategoryRaw,
    itemsByCampus,
    usersByCampus,
    signupRows,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { emailVerified: true } }),
    db.item.count(),
    db.item.count({ where: { status: "ACTIVE" } }),
    db.item.count({ where: { status: "SOLD" } }),
    db.item.count({ where: { status: "RESERVED" } }),
    db.conversation.count(),
    db.message.count(),
    db.favorite.count(),
    db.report.count({ where: { status: "OPEN" } }),
    db.campus.findMany({ select: { id: true, name: true } }),
    db.user.count({ where: { createdAt: { gte: since7 } } }),
    db.item.count({ where: { createdAt: { gte: since7 } } }),
    db.item.aggregate({
      where: { status: "SOLD" },
      _sum: { price: true },
    }),
    db.item.aggregate({ _sum: { shareCount: true } }),
    db.item.groupBy({ by: ["category"], _count: { _all: true } }),
    db.item.groupBy({ by: ["campusId"], _count: { _all: true } }),
    db.user.groupBy({ by: ["campusId"], _count: { _all: true } }),
    // Daily signups over the last 14 days.
    db.$queryRaw<{ day: Date; count: bigint }[]>`
      SELECT date_trunc('day', "createdAt") AS day, COUNT(*)::bigint AS count
      FROM "User"
      WHERE "createdAt" >= ${daysAgo(14)}
      GROUP BY day
      ORDER BY day ASC
    `,
  ]);

  const itemCountByCampus = new Map(
    itemsByCampus.map((r) => [r.campusId ?? "none", r._count._all])
  );
  const userCountByCampus = new Map(
    usersByCampus.map((r) => [r.campusId ?? "none", r._count._all])
  );
  const byCampus: CampusStat[] = campusRows
    .map((c) => ({
      id: c.id,
      name: c.name,
      users: userCountByCampus.get(c.id) ?? 0,
      items: itemCountByCampus.get(c.id) ?? 0,
    }))
    .sort((a, b) => b.users - a.users);

  const byCategory: CategoryStat[] = byCategoryRaw
    .map((r) => ({ category: r.category, count: r._count._all }))
    .sort((a, b) => b.count - a.count);

  const signups14d: DailyPoint[] = signupRows.map((r) => ({
    date: r.day.toISOString().slice(0, 10),
    count: Number(r.count),
  }));

  // --- Recent activity feed: pull the latest few of each event type, merge,
  // sort by time, keep the newest 20. Cheap (small, indexed limit queries). ---
  const [recentUsers, recentItems, recentSales, recentReports, topItemRows, topSellerRows] =
    await Promise.all([
      db.user.findMany({
        orderBy: { createdAt: "desc" },
        take: 8,
        select: { id: true, name: true, createdAt: true },
      }),
      db.item.findMany({
        orderBy: { createdAt: "desc" },
        take: 8,
        select: { id: true, title: true, createdAt: true, seller: { select: { name: true } } },
      }),
      db.item.findMany({
        where: { status: "SOLD", soldAt: { not: null } },
        orderBy: { soldAt: "desc" },
        take: 8,
        select: { id: true, title: true, price: true, soldAt: true },
      }),
      db.report.findMany({
        orderBy: { createdAt: "desc" },
        take: 8,
        select: { id: true, itemId: true, createdAt: true },
      }),
      db.item.findMany({
        orderBy: { favorites: { _count: "desc" } },
        take: 5,
        select: { id: true, title: true, price: true, _count: { select: { favorites: true } } },
      }),
      db.item.groupBy({
        by: ["sellerId"],
        where: { status: "SOLD" },
        _count: { _all: true },
        orderBy: { _count: { sellerId: "desc" } },
        take: 5,
      }),
    ]);

  const events: ActivityEvent[] = [
    ...recentUsers.map((u) => ({
      kind: "SIGNUP" as const,
      at: u.createdAt.toISOString(),
      text: `${u.name} joined CampusKart`,
      href: `/users/${u.id}`,
    })),
    ...recentItems.map((i) => ({
      kind: "LISTING" as const,
      at: i.createdAt.toISOString(),
      text: `${i.seller.name} listed “${i.title}”`,
      href: `/items/${i.id}`,
    })),
    ...recentSales.map((i) => ({
      kind: "SALE" as const,
      at: (i.soldAt as Date).toISOString(),
      text: `“${i.title}” sold`,
      href: `/items/${i.id}`,
    })),
    ...recentReports.map((r) => ({
      kind: "REPORT" as const,
      at: r.createdAt.toISOString(),
      text: `A listing was reported`,
      href: `/items/${r.itemId}`,
    })),
  ]
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .slice(0, 20);

  const topItems: TopItem[] = topItemRows
    .filter((i) => i._count.favorites > 0)
    .map((i) => ({ id: i.id, title: i.title, favorites: i._count.favorites, price: i.price }));

  const sellerIds = topSellerRows.map((r) => r.sellerId);
  const sellerNames = new Map(
    (
      await db.user.findMany({
        where: { id: { in: sellerIds } },
        select: { id: true, name: true },
      })
    ).map((u) => [u.id, u.name])
  );
  const topSellers: TopSeller[] = topSellerRows.map((r) => ({
    id: r.sellerId,
    name: sellerNames.get(r.sellerId) ?? "Unknown",
    sold: r._count._all,
  }));

  return {
    totals: {
      users,
      verifiedUsers,
      items,
      activeItems,
      soldItems,
      reservedItems,
      conversations,
      messages,
      favorites,
      openReports,
      campuses: campusRows.length,
      shares: sharesAgg._sum.shareCount ?? 0,
    },
    soldValuePaise: soldAgg._sum.price ?? 0,
    newUsers7d,
    newItems7d,
    signups14d,
    byCampus,
    byCategory,
    recentActivity: events,
    topItems,
    topSellers,
  };
}
