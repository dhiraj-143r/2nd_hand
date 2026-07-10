import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageSquareHeart } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { MarkFeedbackReadButton } from "@/components/admin/feedback-actions";
import { FeedbackReply } from "@/components/admin/feedback-reply";
import { getCurrentUser, isAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "Feedback" };
export const dynamic = "force-dynamic";

export default async function AdminFeedbackPage() {
  if (!isAdmin(await getCurrentUser())) notFound();

  const feedback = await db.feedback.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { user: { select: { name: true, email: true } } },
  });
  const unread = feedback.filter((f) => !f.readAt).length;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 md:px-6">
      <Link
        href="/admin"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" /> Admin
      </Link>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MessageSquareHeart aria-hidden className="size-5 text-primary" />
          <h1 className="text-xl font-bold tracking-tight">Feedback</h1>
          {unread > 0 && <Badge variant="secondary">{unread} new</Badge>}
        </div>
        {unread > 0 && <MarkFeedbackReadButton />}
      </div>

      {feedback.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-6 py-16 text-center">
          <p className="text-base font-semibold">No feedback yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Student suggestions and bug reports will show up here.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {feedback.map((f) => (
            <li
              key={f.id}
              className={cn(
                "space-y-2 rounded-xl border border-border/70 p-4",
                !f.readAt && "border-primary/30 bg-accent/30"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">
                  {f.user.name}{" "}
                  <span className="font-normal text-muted-foreground">
                    ({f.user.email})
                  </span>
                </p>
                <span
                  suppressHydrationWarning
                  className="shrink-0 text-xs text-muted-foreground"
                >
                  {timeAgo(f.createdAt)}
                </span>
              </div>
              <p className="text-sm whitespace-pre-wrap">{f.message}</p>
              {f.images.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {f.images.map((url) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="relative size-20 overflow-hidden rounded-lg border border-border"
                    >
                      <Image
                        src={url}
                        alt="Feedback attachment"
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    </a>
                  ))}
                </div>
              )}
              <FeedbackReply feedbackId={f.id} email={f.user.email} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
