"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Mail, Reply } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

/**
 * Admin reply control for a feedback item. Sends the reply as an in-app
 * notification to the student, and offers a mailto link as an alternative.
 */
export function FeedbackReply({
  feedbackId,
  email,
}: {
  feedbackId: string;
  email: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/feedback/${feedbackId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error?.message ?? "Couldn't send reply.");
        return;
      }
      setSent(true);
      setOpen(false);
      setMessage("");
      startTransition(() => router.refresh());
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <p className="pt-1 text-xs font-medium text-primary">
        Reply sent — it&apos;s in their notifications ✓
      </p>
    );
  }

  return (
    <div className="pt-1">
      {open ? (
        <div className="space-y-2">
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Type your reply — the student sees it in their notifications…"
            autoFocus
          />
          {error && <p className="text-xs text-destructive">{error}</p>}
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={send}
              disabled={busy || message.trim().length < 2}
            >
              {busy ? "Sending…" : "Send reply"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
              disabled={busy}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
            <Reply aria-hidden data-icon="inline-start" />
            Reply in app
          </Button>
          <a
            href={`mailto:${email}?subject=${encodeURIComponent(
              "Re: your CampusKart feedback"
            )}`}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <Mail aria-hidden className="size-3.5" />
            Email instead
          </a>
        </div>
      )}
    </div>
  );
}
