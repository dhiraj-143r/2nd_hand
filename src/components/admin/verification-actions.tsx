"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ApiEnvelope {
  success: boolean;
  error?: { message: string };
}

/**
 * Client-side actions for each verification request on the admin page.
 * Handles approve, reject, and revoke via fetch() calls.
 */
export function VerificationActions({
  requestId,
  status,
}: {
  requestId: string;
  status: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showReject, setShowReject] = useState(false);
  const [reason, setReason] = useState("");

  async function doAction(action: "approve" | "reject" | "revoke") {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/verifications/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          reason: action === "approve" ? undefined : reason || "Rejected by admin.",
        }),
      });
      const body = (await res.json()) as ApiEnvelope;
      if (body.success) {
        router.refresh();
        return;
      }
      setError(body.error?.message ?? "Action failed.");
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  const canApprove = status === "PENDING" || status === "REJECTED";
  const canReject =
    status === "PENDING" ||
    status === "AUTO_APPROVED" ||
    status === "APPROVED";
  const rejectLabel =
    status === "AUTO_APPROVED" || status === "APPROVED" ? "Revoke" : "Reject";
  const rejectAction =
    status === "AUTO_APPROVED" || status === "APPROVED" ? "revoke" : "reject";

  return (
    <div className="flex shrink-0 flex-col gap-2">
      <div className="flex gap-2">
        {canApprove && (
          <Button
            size="sm"
            className="h-8 bg-green-600 text-white hover:bg-green-700"
            onClick={() => doAction("approve")}
            disabled={busy}
          >
            <CheckCircle2 aria-hidden className="size-3.5" />
            {busy ? "…" : "Approve"}
          </Button>
        )}
        {canReject && (
          <Button
            size="sm"
            variant="destructive"
            className="h-8"
            onClick={() => {
              if (showReject) {
                doAction(rejectAction as "reject" | "revoke");
              } else {
                setShowReject(true);
              }
            }}
            disabled={busy}
          >
            <XCircle aria-hidden className="size-3.5" />
            {busy ? "…" : rejectLabel}
          </Button>
        )}
      </div>
      {showReject && (
        <Input
          placeholder="Rejection reason…"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="h-8 text-xs"
          autoFocus
        />
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
