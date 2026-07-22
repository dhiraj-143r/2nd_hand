import Link from "next/link";
import { notFound } from "next/navigation";
import { Search, ChevronLeft, ChevronRight, MessageCircle } from "lucide-react";

import { getCurrentUser, isAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";

export const metadata = { title: "User Directory · Admin" };

export default async function AdminUserDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  if (!isAdmin(await getCurrentUser())) notFound();

  const params = await searchParams;
  const page = typeof params.page === "string" ? parseInt(params.page) : 1;
  const q = typeof params.q === "string" ? params.q : "";
  const campusFilter = typeof params.campus === "string" ? params.campus : "";

  const pageSize = 50;
  const skip = (Math.max(1, page) - 1) * pageSize;

  const where: Prisma.UserWhereInput = {
    AND: [
      q ? {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
        ],
      } : {},
      campusFilter ? { campusId: campusFilter } : {},
    ],
  };

  const [totalUsers, users, campuses] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where,
      skip,
      take: pageSize,
      orderBy: { createdAt: "desc" },
      include: {
        campus: { select: { name: true } },
        _count: { select: { items: true } },
      },
    }),
    db.campus.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalUsers / pageSize));

  // Get share counts for these specific users
  const userIds = users.map((u) => u.id);
  const shareCounts = await db.item.groupBy({
    by: ["sellerId"],
    where: { sellerId: { in: userIds } },
    _sum: { shareCount: true },
  });

  const shareCountMap = new Map(shareCounts.map((s) => [s.sellerId, s._sum.shareCount || 0]));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-6">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/admin"
            className="mb-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft aria-hidden className="size-4" /> Admin
          </Link>
          <h1 className="text-xl font-bold tracking-tight">User Directory</h1>
          <p className="text-sm text-muted-foreground">
            {totalUsers.toLocaleString()} users found
          </p>
        </div>
      </div>

      {/* Filters */}
      <form className="mb-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Search by name, email, or phone..."
            className="w-full rounded-xl border border-border/70 bg-background py-2 pl-9 pr-4 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </div>
        <select
          name="campus"
          defaultValue={campusFilter}
          className="rounded-xl border border-border/70 bg-background px-4 py-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <option value="">All Campuses</option>
          {campuses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-xl bg-primary px-6 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Filter
        </button>
      </form>

      {/* Data Table */}
      <div className="overflow-x-auto rounded-xl border border-border/70 bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/70 bg-muted/30">
              <th className="px-4 py-3 text-left font-medium">User</th>
              <th className="px-4 py-3 text-left font-medium">Contact</th>
              <th className="px-4 py-3 text-left font-medium">College</th>
              <th className="px-4 py-3 text-right font-medium">Listings</th>
              <th className="px-4 py-3 text-right font-medium">Item Clicks</th>
              <th className="px-4 py-3 text-right font-medium">Joined</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  No users found.
                </td>
              </tr>
            ) : (
              users.map((user) => (
                <tr key={user.id} className="border-b border-border/40 last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <div className="font-medium text-foreground">{user.name}</div>
                    <div className="text-xs text-muted-foreground">{user.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    {user.phone ? (
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{user.phone}</span>
                        {user.whatsappOptIn && (
                          <Link
                            href={`https://wa.me/${user.phone.replace(/[^0-9]/g, "")}`}
                            target="_blank"
                            className="text-green-600 hover:text-green-700"
                            title="Chat on WhatsApp"
                          >
                            <MessageCircle className="size-4" />
                          </Link>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="max-w-[200px] truncate">{user.university}</div>
                    <div className="text-xs text-muted-foreground">
                      {user.campus?.name || "No campus assigned"}
                      {user.campusVerified && " ✓"}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-medium">
                    {user._count.items}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {shareCountMap.get(user.id) || 0}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-muted-foreground whitespace-nowrap">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </p>
          <div className="flex items-center gap-2">
            {page > 1 && (
              <Link
                href={`/admin/users/directory?page=${page - 1}&q=${q}&campus=${campusFilter}`}
                className="flex items-center gap-1 rounded-lg border border-border/70 bg-background px-3 py-1.5 text-sm hover:bg-muted/60"
              >
                <ChevronLeft className="size-4" /> Prev
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={`/admin/users/directory?page=${page + 1}&q=${q}&campus=${campusFilter}`}
                className="flex items-center gap-1 rounded-lg border border-border/70 bg-background px-3 py-1.5 text-sm hover:bg-muted/60"
              >
                Next <ChevronRight className="size-4" />
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
