"use client";

/**
 * Live thread view: day-grouped bubbles + composer, driven by useConversation
 * (polling transport with optimistic sends). Auto-scrolls to the bottom on new
 * messages unless the reader has scrolled up, in which case a "New messages"
 * pill offers the jump instead of yanking their position.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, RotateCcw, SendHorizontal, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useConversation, type UiMessage } from "@/components/chat/use-conversation";
import { WhatsappNudge } from "@/components/whatsapp-nudge";
import type { ChatMessage } from "@/lib/conversations";
import { cn } from "@/lib/utils";

const NEAR_BOTTOM_PX = 120;

function dayLabel(iso: string): string {
  const d = new Date(iso);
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

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function groupByDay(messages: UiMessage[]): { day: string; messages: UiMessage[] }[] {
  const groups: { day: string; messages: UiMessage[] }[] = [];
  for (const m of messages) {
    const day = dayLabel(m.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.messages.push(m);
    else groups.push({ day, messages: [m] });
  }
  return groups;
}

function Bubble({
  message,
  own,
  onRetry,
  onDiscard,
}: {
  message: UiMessage;
  own: boolean;
  onRetry: (id: string) => void;
  onDiscard: (id: string) => void;
}) {
  return (
    <div className={cn("flex", own ? "justify-end" : "justify-start")}>
      <div className={cn("max-w-[80%] sm:max-w-[70%]", own && "text-right")}>
        <div
          className={cn(
            "inline-block rounded-2xl px-3.5 py-2 text-left text-sm break-words whitespace-pre-wrap",
            own
              ? "rounded-br-md bg-primary text-primary-foreground"
              : "rounded-bl-md bg-muted text-foreground",
            message.pending && "opacity-60",
            message.failed && "bg-destructive/10 text-destructive"
          )}
        >
          {message.body}
        </div>
        <p
          suppressHydrationWarning
          className="mt-0.5 px-1 text-[0.625rem] text-muted-foreground"
        >
          {message.failed ? (
            <span className="inline-flex items-center gap-2 text-destructive">
              Failed to send
              <button
                type="button"
                onClick={() => onRetry(message.id)}
                className="inline-flex items-center gap-0.5 font-medium underline-offset-2 hover:underline"
              >
                <RotateCcw aria-hidden className="size-3" /> Retry
              </button>
              <button
                type="button"
                onClick={() => onDiscard(message.id)}
                aria-label="Discard message"
                className="inline-flex items-center hover:text-foreground"
              >
                <X aria-hidden className="size-3" />
              </button>
            </span>
          ) : message.pending ? (
            "Sending…"
          ) : (
            timeLabel(message.createdAt)
          )}
        </p>
      </div>
    </div>
  );
}

export function MessageThread({
  conversationId,
  viewerId,
  initialMessages,
  hasPhone,
  disabled,
  disabledReason,
}: {
  conversationId: string;
  viewerId: string;
  initialMessages: ChatMessage[];
  /** Whether the viewer already has a phone number (skip nudge if true). */
  hasPhone?: boolean;
  /** e.g. the item was hidden by moderation */
  disabled?: boolean;
  disabledReason?: string;
}) {
  const { messages, send, retry, discard } = useConversation({
    conversationId,
    viewerId,
    initialMessages,
  });

  // Track whether the viewer has sent at least one message in this thread
  const viewerHasSent = messages.some((m) => m.senderId === viewerId && !m.pending);

  const scrollRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState("");
  const [showJump, setShowJump] = useState(false);
  const nearBottomRef = useRef(true);
  const lastCountRef = useRef(messages.length);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior });
    setShowJump(false);
  }, []);

  // Track whether the reader is near the bottom.
  const onScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    nearBottomRef.current = nearBottom;
    if (nearBottom) setShowJump(false);
  }, []);

  // Initial position: bottom of the thread (no state involved — the jump
  // pill is already hidden on mount).
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight });
  }, []);

  // New messages: follow if near bottom, otherwise offer the jump pill.
  // Deferred to a frame so scroll/setState never runs synchronously in the effect.
  useEffect(() => {
    if (messages.length === lastCountRef.current) return;
    lastCountRef.current = messages.length;
    const frame = requestAnimationFrame(() => {
      if (nearBottomRef.current) scrollToBottom("smooth");
      else setShowJump(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [messages.length, scrollToBottom]);

  const submit = useCallback(() => {
    const body = draft.trim();
    if (!body || disabled) return;
    send(body);
    setDraft("");
    // Sending your own message always follows to the bottom.
    requestAnimationFrame(() => scrollToBottom("smooth"));
  }, [draft, disabled, send, scrollToBottom]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4"
      >
        {groupByDay(messages).map((group) => (
          <div key={group.day} className="space-y-2">
            <div className="sticky top-0 z-10 flex justify-center py-1">
              <span className="rounded-full border border-border/60 bg-background/90 px-2.5 py-0.5 text-[0.6875rem] font-medium text-muted-foreground backdrop-blur">
                {group.day}
              </span>
            </div>
            {group.messages.map((m) => (
              <Bubble
                key={m.id}
                message={m}
                own={m.senderId === viewerId}
                onRetry={retry}
                onDiscard={discard}
              />
            ))}
          </div>
        ))}
      </div>

      {showJump && (
        <div className="pointer-events-none absolute inset-x-0 bottom-20 flex justify-center">
          <button
            type="button"
            onClick={() => scrollToBottom("smooth")}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ArrowDown aria-hidden className="size-3.5" />
            New messages
          </button>
        </div>
      )}

      {/* Optional WhatsApp nudge — shown only when user has no phone AND has sent a message */}
      {!hasPhone && viewerHasSent && (
        <WhatsappNudge
          variant="inline"
          hook="Get instant WhatsApp alerts when they reply"
          dismissKey={`wa-nudge-chat-${conversationId}`}
          className="mx-3 mb-1"
        />
      )}

      <div className="border-t border-border/70 p-3">
        {disabled ? (
          <p className="py-1.5 text-center text-sm text-muted-foreground">
            {disabledReason ?? "You can no longer reply in this conversation."}
          </p>
        ) : (
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              rows={Math.min(4, Math.max(1, draft.split("\n").length))}
              maxLength={1000}
              placeholder="Type a message…"
              aria-label="Message"
              className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <Button
              type="submit"
              size="icon"
              aria-label="Send message"
              disabled={!draft.trim()}
              className="shrink-0 rounded-full"
            >
              <SendHorizontal aria-hidden />
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
