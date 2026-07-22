"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessagesSquare, ArrowLeft } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import type { ConversationThread } from "@/lib/conversations";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function ThreadRow({
  thread,
  active,
}: {
  thread: ConversationThread;
  active: boolean;
}) {
  const preview = thread.lastMessage
    ? `${thread.lastMessage.isOwn ? "You: " : ""}${thread.lastMessage.body}`
    : "No messages yet";
  const when = thread.lastMessage?.createdAt ?? thread.updatedAt;
  const unread = thread.unreadCount > 0;

  return (
    <li>
      <Link
        href={`/chats/${thread.id}`}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex gap-3 px-4 py-3 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
          active
            ? "bg-accent/70 lg:border-r-2 lg:border-primary"
            : "hover:bg-muted/60"
        )}
      >
        <Avatar size="lg" className="mt-0.5 shrink-0">
          {thread.otherParty.avatarUrl ? (
            <AvatarImage src={thread.otherParty.avatarUrl} alt="" />
          ) : null}
          <AvatarFallback className="bg-primary/10 font-semibold text-primary">
            {initials(thread.otherParty.name)}
          </AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p
              className={cn(
                "truncate text-sm",
                unread ? "font-bold" : "font-semibold"
              )}
            >
              {thread.otherParty.name}
            </p>
            <span
              suppressHydrationWarning
              className="shrink-0 text-xs text-muted-foreground"
            >
              {timeAgo(when)}
            </span>
          </div>

          <div className="mt-0.5 flex items-center gap-1.5">
            <span className="relative size-4 shrink-0 overflow-hidden rounded-sm bg-muted">
              <Image
                src={
                  thread.item.coverUrl ??
                  `https://picsum.photos/seed/${thread.item.id}/80/80`
                }
                alt=""
                fill
                sizes="16px"
                className="object-cover"
              />
            </span>
            <p className="truncate text-xs text-muted-foreground">
              {thread.item.title}
            </p>
          </div>

          <div className="mt-0.5 flex items-center justify-between gap-2">
            <p
              className={cn(
                "truncate text-sm",
                unread ? "font-medium text-foreground" : "text-muted-foreground"
              )}
            >
              {preview}
            </p>
            {unread && (
              <span
                aria-label={`${thread.unreadCount} unread ${
                  thread.unreadCount === 1 ? "message" : "messages"
                }`}
                className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground tabular-nums"
              >
                {thread.unreadCount > 99 ? "99+" : thread.unreadCount}
              </span>
            )}
          </div>
        </div>
      </Link>
    </li>
  );
}

export function ConversationList({
  threads,
}: {
  threads: ConversationThread[];
}) {
  const pathname = usePathname();

  if (threads.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 px-6 py-16 text-center">
        <div className="flex size-14 items-center justify-center rounded-full border border-primary/20 bg-accent">
          <MessagesSquare aria-hidden className="size-7 text-primary" />
        </div>
        <div className="space-y-1">
          <h2 className="text-base font-semibold">No chats yet</h2>
          <p className="max-w-60 text-sm text-muted-foreground">
            Find something you like and hit &ldquo;Chat with seller&rdquo; to
            start a conversation.
          </p>
        </div>
        <Button render={<Link href="/browse" />}>Browse items</Button>
      </div>
    );
  }

  return (
    <nav aria-label="Conversations">
      <div className="flex items-center gap-2 px-4 pt-4 pb-2 lg:pt-3">
        <Link href="/profile" className="-ml-1 inline-flex shrink-0 items-center justify-center rounded-md p-1.5 text-muted-foreground hover:bg-muted/50 hover:text-foreground">
          <ArrowLeft aria-hidden className="size-5" />
          <span className="sr-only">Profile</span>
        </Link>
        <h1 className="text-lg font-bold tracking-tight">Chats</h1>
      </div>
      <ul className="divide-y divide-border/60">
        {threads.map((thread) => (
          <ThreadRow
            key={thread.id}
            thread={thread}
            active={pathname === `/chats/${thread.id}`}
          />
        ))}
      </ul>
    </nav>
  );
}
