"use client";

/**
 * Client transport for a conversation thread.
 *
 * This hook is the ONLY place the chat UI talks to the wire, and its contract
 * is transport-agnostic: "a stream of messages, dedup'd by id, plus an
 * optimistic send queue". Today the stream is a 4-second poll of
 * GET /api/conversations/:id/messages?after=<lastServerId> that pauses while
 * the tab is hidden/blurred; swapping in SSE or WebSockets later means
 * replacing the poll loop here and nothing else.
 *
 * Invariants the UI can rely on:
 *   - `messages` is sorted (createdAt, id) and contains no duplicate ids —
 *     the incremental fetch may legitimately re-send same-millisecond rows,
 *     and an optimistic send may race its own poll; both merge cleanly.
 *   - Optimistic sends get a client-generated id and `pending: true`; they
 *     are replaced in place by the server row (or flagged `failed` with a
 *     retry affordance — the message text is never silently lost).
 *   - Incoming messages that arrive while the tab is visible are marked read
 *     server-side automatically (and the nav badges refresh).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/conversations";
import { invalidateBadges } from "@/components/layout/nav-badges";

const POLL_INTERVAL_MS = 4000;

export interface UiMessage extends ChatMessage {
  /** Sent optimistically, no server ack yet. */
  pending?: boolean;
  /** Send failed — offer retry; body is preserved. */
  failed?: boolean;
}

interface Envelope<T> {
  success?: boolean;
  data?: T;
  error?: { code?: string; message?: string };
}

function sortMessages(list: UiMessage[]): UiMessage[] {
  return [...list].sort((a, b) => {
    // Pending messages always sink to the end (they're the newest intent).
    if (Boolean(a.pending || a.failed) !== Boolean(b.pending || b.failed)) {
      return a.pending || a.failed ? 1 : -1;
    }
    const at = Date.parse(a.createdAt);
    const bt = Date.parse(b.createdAt);
    if (at !== bt) return at - bt;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/** Merge new server rows into the list, deduping by id. */
function mergeServerMessages(prev: UiMessage[], incoming: ChatMessage[]): UiMessage[] {
  if (incoming.length === 0) return prev;
  const known = new Set(prev.map((m) => m.id));
  const additions = incoming.filter((m) => !known.has(m.id));
  // Server rows can also update readAt on rows we already have.
  const byId = new Map(incoming.map((m) => [m.id, m]));
  const updated = prev.map((m) => {
    const server = byId.get(m.id);
    return server ? { ...m, ...server, pending: false, failed: false } : m;
  });
  if (additions.length === 0) return updated; // order unchanged
  return sortMessages([...updated, ...additions]);
}

export function useConversation({
  conversationId,
  viewerId,
  initialMessages,
}: {
  conversationId: string;
  viewerId: string;
  initialMessages: ChatMessage[];
}) {
  const [messages, setMessages] = useState<UiMessage[]>(() =>
    sortMessages(initialMessages)
  );
  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // ---- read receipts --------------------------------------------------------

  const markRead = useCallback(async () => {
    try {
      await fetch(`/api/conversations/${conversationId}/read`, {
        method: "POST",
      });
      invalidateBadges();
    } catch {
      // Best-effort; the next poll/open retries implicitly.
    }
  }, [conversationId]);

  // Mark read on open.
  useEffect(() => {
    void markRead();
  }, [markRead]);

  // ---- polling loop ---------------------------------------------------------

  const poll = useCallback(async () => {
    const lastServer = [...messagesRef.current]
      .reverse()
      .find((m) => !m.pending && !m.failed);
    const after = lastServer ? `?after=${encodeURIComponent(lastServer.id)}` : "";
    try {
      const res = await fetch(
        `/api/conversations/${conversationId}/messages${after}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const json = (await res.json()) as Envelope<{ messages: ChatMessage[] }>;
      const incoming = json.data?.messages ?? [];
      if (incoming.length === 0) return;

      setMessages((prev) => mergeServerMessages(prev, incoming));

      // Incoming from the other party while we're looking at the thread →
      // mark read immediately (sender sees the receipt on their next poll).
      const hasForeignUnread = incoming.some(
        (m) => m.senderId !== viewerId && !m.readAt
      );
      if (hasForeignUnread && document.visibilityState === "visible") {
        void markRead();
      }
    } catch {
      // Network blip — the next tick retries. Polling is inherently resumable.
    }
  }, [conversationId, viewerId, markRead]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;

    const start = () => {
      if (timer !== null) return;
      timer = setInterval(() => void poll(), POLL_INTERVAL_MS);
    };
    const stop = () => {
      if (timer === null) return;
      clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void poll(); // catch up immediately after being hidden
        start();
      } else {
        stop();
      }
    };
    const onFocus = () => {
      void poll();
      start();
    };
    const onBlur = () => stop();

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("blur", onBlur);
    if (document.visibilityState === "visible") start();

    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("blur", onBlur);
    };
  }, [poll]);

  // ---- optimistic send ------------------------------------------------------

  const deliver = useCallback(
    async (clientId: string, body: string) => {
      try {
        const res = await fetch(
          `/api/conversations/${conversationId}/messages`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ body }),
          }
        );
        const json = (await res.json().catch(() => null)) as Envelope<{
          message: ChatMessage;
        }> | null;

        if (!res.ok || !json?.success || !json.data) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === clientId ? { ...m, pending: false, failed: true } : m
            )
          );
          return;
        }

        const server = json.data.message;
        setMessages((prev) => {
          // The poll may have already delivered the server row — drop the
          // optimistic one instead of duplicating.
          const alreadyThere = prev.some((m) => m.id === server.id);
          const withoutOptimistic = prev.filter((m) => m.id !== clientId);
          return alreadyThere
            ? withoutOptimistic
            : sortMessages([...withoutOptimistic, server]);
        });
      } catch {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === clientId ? { ...m, pending: false, failed: true } : m
          )
        );
      }
    },
    [conversationId]
  );

  const send = useCallback(
    (body: string) => {
      const trimmed = body.trim();
      if (!trimmed) return;
      const clientId = `client-${crypto.randomUUID()}`;
      const optimistic: UiMessage = {
        id: clientId,
        conversationId,
        senderId: viewerId,
        body: trimmed,
        createdAt: new Date().toISOString(),
        readAt: null,
        pending: true,
      };
      setMessages((prev) => sortMessages([...prev, optimistic]));
      void deliver(clientId, trimmed);
    },
    [conversationId, viewerId, deliver]
  );

  const retry = useCallback(
    (clientId: string) => {
      const failed = messagesRef.current.find(
        (m) => m.id === clientId && m.failed
      );
      if (!failed) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === clientId ? { ...m, pending: true, failed: false } : m
        )
      );
      void deliver(clientId, failed.body);
    },
    [deliver]
  );

  const discard = useCallback((clientId: string) => {
    setMessages((prev) => prev.filter((m) => m.id !== clientId));
  }, []);

  return { messages, send, retry, discard };
}
