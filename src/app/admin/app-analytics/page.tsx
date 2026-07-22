/**
 * /admin/app-analytics — Comprehensive app tracking dashboard.
 *
 * Shows:
 *   - Total app downloads (with daily/weekly trends)
 *   - Active devices (push token registrations)
 *   - User campus adoption
 *   - Recent download log
 *   - Users without campus assigned
 */
import { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  Download,
  Smartphone,
  Users,
  Building2,
  TrendingUp,
  AlertTriangle,
  Globe,
} from "lucide-react";

import { getCurrentUser, isAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { PdfDownloadButton } from "@/components/admin/pdf-download-button";

export const metadata: Metadata = { title: "App Analytics" };

export default async function AppAnalyticsPage() {
  if (!isAdmin(await getCurrentUser())) redirect("/");

  const now = new Date();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  // Fetch all stats in parallel
  const [
    totalDownloads,
    downloadsToday,
    downloads7d,
    downloads30d,
    totalUsers,
    usersWithCampus,
    usersWithPush,
    totalDevices,
    campusBreakdown,
    recentDownloads,
    usersWithoutCampus,
  ] = await Promise.all([
    db.appDownload.count(),
    db.appDownload.count({ where: { createdAt: { gte: oneDayAgo } } }),
    db.appDownload.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    db.appDownload.count({ where: { createdAt: { gte: thirtyDaysAgo } } }),
    db.user.count(),
    db.user.count({ where: { campusId: { not: null } } }),
    db.user.count({ where: { pushTokens: { some: {} } } }),
    db.pushToken.count(),
    db.user.groupBy({
      by: ["campusId"],
      _count: { _all: true },
    }),
    db.appDownload.findMany({
      take: 20,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { name: true, email: true } } },
    }),
    db.user.findMany({
      where: { campusId: null },
      select: { id: true, name: true, email: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);
  
  campusBreakdown.sort((a, b) => b._count._all - a._count._all);

  // Resolve campus names
  const campusIds = campusBreakdown
    .map((r) => r.campusId)
    .filter((id): id is string => id !== null);
  const campuses =
    campusIds.length > 0
      ? await db.campus.findMany({
          where: { id: { in: campusIds } },
          select: { id: true, name: true },
        })
      : [];
  const campusMap = new Map(campuses.map((c) => [c.id, c.name]));

  const campusAdoptionRate =
    totalUsers > 0 ? Math.round((usersWithCampus / totalUsers) * 100) : 0;
  const pushAdoptionRate =
    totalUsers > 0 ? Math.round((usersWithPush / totalUsers) * 100) : 0;

  return (
    <div id="app-analytics-dashboard" className="mx-auto max-w-6xl space-y-8 px-4 py-8 bg-background">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">📊 App Analytics</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track app downloads, device registrations, campus adoption, and user
            engagement.
          </p>
        </div>
        <PdfDownloadButton targetId="app-analytics-dashboard" filename="App_Analytics_Report.pdf" />
      </div>

      {/* ── Top Stats Grid ── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<Download className="size-5" />}
          label="Total Downloads"
          value={totalDownloads}
          trend={`${downloadsToday} today · ${downloads7d} this week`}
          color="blue"
        />
        <StatCard
          icon={<Smartphone className="size-5" />}
          label="Registered Devices"
          value={totalDevices}
          trend={`${usersWithPush} users with push (${pushAdoptionRate}%)`}
          color="green"
        />
        <StatCard
          icon={<Building2 className="size-5" />}
          label="Campus Assigned"
          value={`${usersWithCampus} / ${totalUsers}`}
          trend={`${campusAdoptionRate}% adoption rate`}
          color="purple"
        />
        <StatCard
          icon={<Users className="size-5" />}
          label="Total Users"
          value={totalUsers}
          trend={`${totalUsers - usersWithCampus} without campus`}
          color="amber"
        />
      </div>

      {/* ── Download Trends ── */}
      <section className="rounded-xl border bg-card p-6">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <TrendingUp className="size-5 text-blue-500" />
          Download Trends
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <TrendBlock label="Last 24 hours" value={downloadsToday} />
          <TrendBlock label="Last 7 days" value={downloads7d} />
          <TrendBlock label="Last 30 days" value={downloads30d} />
        </div>
      </section>

      {/* ── Campus Breakdown ── */}
      <section className="rounded-xl border bg-card p-6">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <Globe className="size-5 text-purple-500" />
          Users by Campus
        </h2>
        {campusBreakdown.length === 0 ? (
          <p className="text-sm text-muted-foreground">No campus data yet.</p>
        ) : (
          <div className="space-y-3">
            {campusBreakdown.map((row) => {
              const name = row.campusId
                ? campusMap.get(row.campusId) ?? "Unknown"
                : "No campus";
              const count = row._count._all;
              const pct =
                totalUsers > 0
                  ? Math.round((count / totalUsers) * 100)
                  : 0;
              return (
                <div key={row.campusId ?? "none"}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className={row.campusId ? "" : "text-amber-500 font-medium"}>
                      {name}
                    </span>
                    <span className="text-muted-foreground">
                      {count} users ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted">
                    <div
                      className={`h-2 rounded-full ${
                        row.campusId
                          ? "bg-primary"
                          : "bg-amber-500"
                      }`}
                      style={{ width: `${Math.max(pct, 2)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Users Without Campus ── */}
      {usersWithoutCampus.length > 0 && (
        <section className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-6">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-amber-500">
            <AlertTriangle className="size-5" />
            Users Without Campus ({usersWithoutCampus.length})
          </h2>
          <div className="space-y-2">
            {usersWithoutCampus.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-lg bg-background p-3 text-sm"
              >
                <div>
                  <p className="font-medium">{u.name || "Unnamed"}</p>
                  <p className="text-muted-foreground">{u.email}</p>
                </div>
                <span className="text-xs text-muted-foreground">
                  Joined {u.createdAt.toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Recent Downloads ── */}
      <section className="rounded-xl border bg-card p-6">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <Download className="size-5 text-blue-500" />
          Recent Downloads
        </h2>
        {recentDownloads.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No downloads tracked yet. Downloads will appear here once users
            click the download button.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-2 pr-4">Time</th>
                  <th className="pb-2 pr-4">User</th>
                  <th className="pb-2 pr-4">IP</th>
                  <th className="pb-2">Device</th>
                </tr>
              </thead>
              <tbody>
                {recentDownloads.map((d) => (
                  <tr key={d.id} className="border-b last:border-0">
                    <td className="py-2 pr-4 whitespace-nowrap">
                      {d.createdAt.toLocaleString()}
                    </td>
                    <td className="py-2 pr-4">
                      {d.user ? (
                        <span className="font-medium">{d.user.name}</span>
                      ) : (
                        <span className="text-muted-foreground">Guest</span>
                      )}
                    </td>
                    <td className="py-2 pr-4 font-mono text-xs">
                      {d.ip ?? "—"}
                    </td>
                    <td className="py-2 max-w-[200px] truncate text-xs text-muted-foreground">
                      {d.userAgent
                        ? d.userAgent.length > 60
                          ? d.userAgent.slice(0, 60) + "…"
                          : d.userAgent
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

// ── Reusable components ──

function StatCard({
  icon,
  label,
  value,
  trend,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  trend: string;
  color: "blue" | "green" | "purple" | "amber";
}) {
  const colors = {
    blue: "bg-blue-500/10 text-blue-500",
    green: "bg-green-500/10 text-green-500",
    purple: "bg-purple-500/10 text-purple-500",
    amber: "bg-amber-500/10 text-amber-500",
  };

  return (
    <div className="rounded-xl border bg-card p-5">
      <div className="flex items-center gap-3">
        <div className={`flex size-10 items-center justify-center rounded-lg ${colors[color]}`}>
          {icon}
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold">{value}</p>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{trend}</p>
    </div>
  );
}

function TrendBlock({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-muted/50 p-4 text-center">
      <p className="text-3xl font-bold">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
