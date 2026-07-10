"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";

import { Button } from "@/components/ui/button";

export function MarkFeedbackReadButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  async function markRead() {
    setBusy(true);
    try {
      await fetch("/api/admin/feedback/read-all", { method: "POST" });
      startTransition(() => router.refresh());
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant="ghost" size="sm" onClick={markRead} disabled={busy}>
      <CheckCheck aria-hidden data-icon="inline-start" />
      Mark all read
    </Button>
  );
}
