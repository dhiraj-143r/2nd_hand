import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessagesSquare } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChatReportActions } from "@/components/admin/chat-report-actions";
import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Chat reports" };

export default async function AdminChatReportsPage() {
  // requireAdmin() throws NotFoundError for non-admins; translate to a 404 page
  // so the surface is invisible, not merely protected.
  try {
    await requireAdmin();
  } catch {
    notFound();
  }

  const reports = await db.conversationReport.findMany({
    where: { status: "OPEN" },
    orderBy: { createdAt: "asc" }, // oldest first — don't let reports rot
    include: {
      reporter: { select: { id: true, name: true, email: true } },
      conversation: {
        select: {
          id: true,
          item: { select: { id: true, title: true } },
          buyer: { select: { id: true, name: true, email: true } },
          seller: { select: { id: true, name: true, email: true } },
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
        <MessagesSquare aria-hidden className="size-5 text-primary" />
        <h1 className="text-xl font-bold tracking-tight">Chat reports</h1>
        <Badge variant="secondary" className="ml-1">
          {reports.length} open
        </Badge>
      </div>

      {reports.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-6 py-16 text-center">
          <p className="text-base font-semibold">All clear 🎉</p>
          <p className="mt-1 text-sm text-muted-foreground">
            No reported conversations. Check back later.
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {reports.map((report) => (
            <li
              key={report.id}
              className="space-y-3 rounded-xl border border-border/70 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    {report.conversation.item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Buyer: {report.conversation.buyer.name} (
                    {report.conversation.buyer.email})
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Seller: {report.conversation.seller.name} (
                    {report.conversation.seller.email})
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

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  render={
                    <Link href={`/admin/chat-reports/${report.conversation.id}`} />
                  }
                >
                  <MessagesSquare aria-hidden data-icon="inline-start" />
                  Read conversation
                </Button>
                <ChatReportActions reportId={report.id} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
