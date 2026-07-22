import Link from "next/link";
import { notFound } from "next/navigation";
import { Users, Globe, Mail, ArrowLeft } from "lucide-react";

import { getCurrentUser, isAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata = { title: "User Stats · Admin" };

export default async function AdminUsersPage() {
  if (!isAdmin(await getCurrentUser())) notFound();

  // Run all queries in parallel for speed.
  const [
    totalUsers,
    googleUsers,
    emailUsers,
    verifiedSellers,
    phoneUsers,
    campusBreakdown,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { googleId: { not: null } } }),
    db.user.count({ where: { googleId: null } }),
    db.user.count({ where: { campusVerified: true } }),
    db.user.count({ where: { phone: { not: null } } }),
    db.campus.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        requireVerificationToSell: true,
        _count: {
          select: {
            users: true,
          },
        },
      },
    }),
  ]);

  // Per-campus Google vs Email breakdown.
  const campusStats = await Promise.all(
    campusBreakdown.map(async (campus) => {
      const [google, email, verified, phone] = await Promise.all([
        db.user.count({
          where: { campusId: campus.id, googleId: { not: null } },
        }),
        db.user.count({
          where: { campusId: campus.id, googleId: null },
        }),
        db.user.count({
          where: { campusId: campus.id, campusVerified: true },
        }),
        db.user.count({
          where: { campusId: campus.id, phone: { not: null } },
        }),
      ]);
      return {
        ...campus,
        total: campus._count.users,
        google,
        email,
        verified,
        phone,
      };
    })
  );

  // Users without a campus.
  const noCampusUsers = await db.user.count({
    where: { campusId: null },
  });

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-6">
      <Link
        href="/admin"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" /> Admin
      </Link>
      <h1 className="mb-5 text-xl font-bold tracking-tight">User Stats</h1>

      {/* Summary cards */}
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          icon={<Users className="size-5" />}
          label="Total Users"
          value={totalUsers}
        />
        <StatCard
          icon={<Globe className="size-5" />}
          label="Google Sign-In"
          value={googleUsers}
          sublabel={`${totalUsers > 0 ? Math.round((googleUsers / totalUsers) * 100) : 0}%`}
          color="blue"
        />
        <StatCard
          icon={<Mail className="size-5" />}
          label="Email/Password"
          value={emailUsers}
          sublabel={`${totalUsers > 0 ? Math.round((emailUsers / totalUsers) * 100) : 0}%`}
          color="amber"
        />
        <StatCard
          icon={<Users className="size-5" />}
          label="Verified Sellers"
          value={verifiedSellers}
          sublabel="campus email verified"
          color="green"
        />
        <StatCard
          icon={<Globe className="size-5" />}
          label="Has Phone"
          value={phoneUsers}
          sublabel={`${totalUsers > 0 ? Math.round((phoneUsers / totalUsers) * 100) : 0}%`}
        />
      </div>

      {/* Per-campus breakdown */}
      <h2 className="mb-3 text-base font-semibold">Per-Campus Breakdown</h2>
      <div className="overflow-x-auto rounded-xl border border-border/70">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/70 bg-muted/30">
              <th className="px-4 py-2.5 text-left font-medium">Campus</th>
              <th className="px-4 py-2.5 text-right font-medium">Total</th>
              <th className="px-4 py-2.5 text-right font-medium">
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-blue-500" />
                  Google
                </span>
              </th>
              <th className="px-4 py-2.5 text-right font-medium">
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-amber-500" />
                  Email
                </span>
              </th>
              <th className="px-4 py-2.5 text-right font-medium">
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-green-500" />
                  Verified
                </span>
              </th>
              <th className="px-4 py-2.5 text-right font-medium">
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-purple-500" />
                  Phone
                </span>
              </th>
              <th className="px-4 py-2.5 text-right font-medium">Verify?</th>
            </tr>
          </thead>
          <tbody>
            {campusStats.map((c) => (
              <tr
                key={c.id}
                className="border-b border-border/40 last:border-0"
              >
                <td className="px-4 py-2.5 font-medium">{c.name}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">
                  {c.total}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-blue-600 dark:text-blue-400">
                  {c.google}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-amber-600 dark:text-amber-400">
                  {c.email}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-green-600 dark:text-green-400">
                  {c.verified}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-purple-600 dark:text-purple-400">
                  {c.phone}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                      c.requireVerificationToSell
                        ? "bg-green-500/10 text-green-700 dark:text-green-400"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {c.requireVerificationToSell ? "On" : "Off"}
                  </span>
                </td>
              </tr>
            ))}
            {noCampusUsers > 0 && (
              <tr className="border-b border-border/40 last:border-0 bg-muted/20">
                <td className="px-4 py-2.5 font-medium text-muted-foreground">
                  No campus assigned
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">
                  {noCampusUsers}
                </td>
                <td className="px-4 py-2.5 text-right" colSpan={5}>
                  <span className="text-xs text-muted-foreground">—</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  sublabel,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  sublabel?: string;
  color?: "blue" | "amber" | "green";
}) {
  const colorClasses = {
    blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    green: "bg-green-500/10 text-green-600 dark:text-green-400",
  };
  const iconClass = color
    ? colorClasses[color]
    : "bg-primary/10 text-primary";

  return (
    <div className="rounded-xl border border-border/70 p-4">
      <div className="flex items-center gap-3">
        <span
          className={`grid size-10 shrink-0 place-content-center rounded-lg ${iconClass}`}
        >
          {icon}
        </span>
        <div>
          <p className="text-2xl font-bold tabular-nums">{value.toLocaleString()}</p>
          <p className="text-xs text-muted-foreground">{label}</p>
          {sublabel && (
            <p className="text-xs text-muted-foreground">{sublabel}</p>
          )}
        </div>
      </div>
    </div>
  );
}
