"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";

import { Button } from "@/components/ui/button";

export function ChatReportActions({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"RESOLVE" | "DISMISS" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function act(action: "RESOLVE" | "DISMISS") {
    setBusy(action);
    setError(null);
    try {
      const res = await fetch(`/api/admin/chat-reports/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error?.message ?? "Action failed. Try again.");
        return;
      }
      startTransition(() => router.refresh());
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="default"
        size="sm"
        onClick={() => act("RESOLVE")}
        disabled={busy !== null}
      >
        <Check aria-hidden data-icon="inline-start" />
        {busy === "RESOLVE" ? "Resolving…" : "Resolve"}
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => act("DISMISS")}
        disabled={busy !== null}
      >
        <X aria-hidden data-icon="inline-start" />
        {busy === "DISMISS" ? "Dismissing…" : "Dismiss"}
      </Button>
      {error && <p className="w-full text-xs text-destructive">{error}</p>}
    </div>
  );
}
