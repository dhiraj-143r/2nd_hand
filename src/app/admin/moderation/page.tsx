import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { ReportActions } from "@/components/admin/report-actions";
import { getCurrentUser, isAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatPrice, timeAgo } from "@/lib/format";

export const metadata = { title: "Moderation" };

export default async function AdminModerationPage() {
  if (!isAdmin(await getCurrentUser())) notFound();

  const reports = await db.report.findMany({
    where: { status: "OPEN" },
    orderBy: { createdAt: "asc" }, // oldest first — don't let reports rot
    include: {
      reporter: { select: { id: true, name: true, email: true } },
      item: {
        select: {
          id: true,
          title: true,
          price: true,
          status: true,
          seller: { select: { id: true, name: true, email: true } },
          images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
        },
      },
    },
  });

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
        <ShieldCheck aria-hidden className="size-5 text-primary" />
        <h1 className="text-xl font-bold tracking-tight">Moderation</h1>
        <Badge variant="secondary" className="ml-1">
          {reports.length} open
        </Badge>
      </div>

      {reports.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-6 py-16 text-center">
          <p className="text-base font-semibold">All clear 🎉</p>
          <p className="mt-1 text-sm text-muted-foreground">
            No open reports. Check back later.
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {reports.map((report) => (
            <li
              key={report.id}
              className="space-y-3 rounded-xl border border-border/70 p-4"
            >
              <div className="flex items-start gap-3">
                <span className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                  <Image
                    src={
                      report.item.images[0]?.url ??
                      `https://picsum.photos/seed/${report.item.id}/160/160`
                    }
                    alt=""
                    fill
                    sizes="64px"
                    className="object-cover"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/items/${report.item.id}`}
                    className="text-sm font-semibold underline-offset-2 hover:underline"
                  >
                    {report.item.title}
                  </Link>
                  <p className="text-sm font-medium text-primary">
                    {formatPrice(report.item.price)}
                    <span className="ml-2 font-normal text-muted-foreground">
                      {report.item.status}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Seller: {report.item.seller.name} ({report.item.seller.email})
                  </p>
                </div>
                <span
                  suppressHydrationWarning
                  className="shrink-0 text-xs text-muted-foreground"
                >
                  {timeAgo(report.createdAt)}
                </span>
              </div>

              <div className="rounded-lg bg-muted/60 px-3 py-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Reported by {report.reporter.name} ({report.reporter.email})
                </p>
                <p className="mt-1 text-sm whitespace-pre-wrap">{report.reason}</p>
              </div>

              <ReportActions reportId={report.id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
