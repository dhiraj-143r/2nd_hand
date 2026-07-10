import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessagesSquare } from "lucide-react";

import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getConversationForAdmin } from "@/lib/conversations";
import { formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reported conversation" };

function dayLabel(d: Date): string {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  if (sameDay(d, today)) return "Today";
  if (sameDay(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: d.getFullYear() === today.getFullYear() ? undefined : "numeric",
  });
}

function timeLabel(d: Date): string {
  return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

export default async function AdminReportedConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Admin gate: invisible to everyone else.
  try {
    await requireAdmin();
  } catch {
    notFound();
  }

  const { id } = await params;

  // PRIVACY GATE: an admin may only read a conversation that has been reported.
  // No report → 404, exactly as if the conversation didn't exist. This is the
  // ONLY path that calls getConversationForAdmin, and it never runs without a
  // matching report — so admins cannot enumerate arbitrary conversations.
  const report = await db.conversationReport.findFirst({
    where: { conversationId: id },
    select: { id: true },
  });
  if (!report) notFound();

  const conversation = await getConversationForAdmin(id);
  if (!conversation) notFound();

  const messages = await db.message.findMany({
    where: { conversationId: id },
    orderBy: { createdAt: "asc" },
    take: 500,
    select: { id: true, senderId: true, body: true, createdAt: true },
  });

  const nameById = new Map<string, string>([
    [conversation.buyer.id, conversation.buyer.name],
    [conversation.seller.id, conversation.seller.name],
  ]);

  // Group messages by calendar day for a readable transcript.
  const groups: { day: string; messages: typeof messages }[] = [];
  for (const m of messages) {
    const day = dayLabel(m.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.messages.push(m);
    else groups.push({ day, messages: [m] });
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-6">
      <Link
        href="/admin/chat-reports"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Chat reports
      </Link>

      <div className="mb-4 flex items-center gap-2">
        <MessagesSquare aria-hidden className="size-5 text-primary" />
        <h1 className="text-xl font-bold tracking-tight">Reported conversation</h1>
      </div>

      <div className="mb-5 space-y-1 rounded-xl border border-border/70 p-4">
        <p className="text-sm font-semibold">{conversation.item.title}</p>
        <p className="text-sm font-medium text-primary">
          {formatPrice(conversation.item.price)}
          <span className="ml-2 font-normal text-muted-foreground">
            {conversation.item.status}
          </span>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Buyer: {conversation.buyer.name} · Seller: {conversation.seller.name}
        </p>
        <p className="text-xs text-muted-foreground">
          Read-only transcript. Admins cannot send messages here.
        </p>
      </div>

      {messages.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-6 py-16 text-center text-sm text-muted-foreground">
          No messages in this conversation yet.
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.day} className="space-y-2">
              <div className="flex items-center justify-center">
                <span className="rounded-full bg-muted px-3 py-0.5 text-xs font-medium text-muted-foreground">
                  {group.day}
                </span>
              </div>
              <ul className="space-y-2">
                {group.messages.map((m) => (
                  <li
                    key={m.id}
                    className="rounded-lg border border-border/70 px-3 py-2"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-xs font-semibold">
                        {nameById.get(m.senderId) ?? "Unknown"}
                      </span>
                      <span
                        suppressHydrationWarning
                        className="shrink-0 text-xs text-muted-foreground"
                      >
                        {timeLabel(m.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm whitespace-pre-wrap">{m.body}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
