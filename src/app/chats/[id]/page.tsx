import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MessageThread } from "@/components/chat/message-thread";
import { ReportChatButton } from "@/components/chat/report-chat-button";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getConversationForUser,
  serializeMessage,
} from "@/lib/conversations";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";

export const metadata = { title: "Chat" };

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default async function ChatThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/chats/${id}`);

  // Check if the user has a phone number for the WhatsApp nudge
  const userProfile = await db.user.findUnique({
    where: { id: user.id },
    select: { phone: true },
  });

  const conversation = await getConversationForUser(id, user.id);
  if (!conversation) notFound();

  const rows = await db.message.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "asc" },
    take: 200,
  });
  const initialMessages = rows.map(serializeMessage);

  const isBuyer = conversation.buyerId === user.id;
  const other = isBuyer ? conversation.seller : conversation.buyer;
  const item = conversation.item;
  const itemHidden = item.status === "HIDDEN";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Thread header */}
      <div className="flex items-center gap-2 border-b border-border/70 px-3 py-2.5">
        <Link
          href="/chats"
          aria-label="Back to chats"
          className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 lg:hidden"
        >
          <ChevronLeft aria-hidden className="size-5" />
        </Link>

        <Avatar className="shrink-0">
          {other.avatarUrl ? <AvatarImage src={other.avatarUrl} alt="" /> : null}
          <AvatarFallback className="bg-primary/10 font-semibold text-primary">
            {initials(other.name)}
          </AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{other.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {isBuyer ? "Seller" : "Buyer"}
          </p>
        </div>

        {/* Item context */}
        {!itemHidden && (
          <Link
            href={`/items/${item.id}`}
            className="flex max-w-48 shrink-0 items-center gap-2 rounded-lg border border-border/70 px-2 py-1.5 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="relative size-8 shrink-0 overflow-hidden rounded-md bg-muted">
              <Image
                src={
                  item.images[0]?.url ??
                  `https://picsum.photos/seed/${item.id}/80/80`
                }
                alt=""
                fill
                sizes="32px"
                className="object-cover"
              />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-medium">
                {item.title}
              </span>
              <span className="block text-xs font-semibold text-primary">
                {formatPrice(item.price)}
                {item.status === "SOLD" && (
                  <span className="ml-1 font-normal text-muted-foreground">
                    · Sold
                  </span>
                )}
              </span>
            </span>
          </Link>
        )}

        {/* Participants only (this page is already participant-gated). */}
        <ReportChatButton conversationId={conversation.id} />
      </div>

      <MessageThread
        conversationId={conversation.id}
        viewerId={user.id}
        initialMessages={initialMessages}
        hasPhone={!!userProfile?.phone}
        disabled={itemHidden}
        disabledReason="This listing is no longer available."
      />
    </div>
  );
}
