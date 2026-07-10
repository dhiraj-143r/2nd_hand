"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { invalidateBadges } from "@/components/layout/nav-badges";

export function MarkAllReadButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);

  async function markAllRead() {
    setBusy(true);
    try {
      await fetch("/api/notifications/read-all", { method: "POST" });
      invalidateBadges();
      startTransition(() => router.refresh());
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={markAllRead}
      disabled={busy || pending}
    >
      <CheckCheck aria-hidden data-icon="inline-start" />
      Mark all read
    </Button>
  );
}
