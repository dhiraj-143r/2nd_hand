"use client";

/**
 * Admin approval queue UI — approve/reject individual items or bulk approve all.
 * Campus filter dropdown, rejection note modal, and optimistic removal from list.
 */
import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCheck,
  Filter,
  Loader2,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/format";

interface PendingItem {
  id: string;
  title: string;
  price: number;
  category: string;
  condition: string;
  description: string;
  createdAt: string;
  coverUrl: string | null;
  seller: { id: string; name: string; email: string };
  campus: { id: string; name: string } | null;
}

interface Campus {
  id: string;
  name: string;
}

interface Props {
  items: PendingItem[];
  campuses: Campus[];
}

export function ApprovalActions({ items: initialItems, campuses }: Props) {
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [campusFilter, setCampusFilter] = React.useState<string>("all");
  const [loadingId, setLoadingId] = React.useState<string | null>(null);
  const [bulkLoading, setBulkLoading] = React.useState(false);
  const [rejectingId, setRejectingId] = React.useState<string | null>(null);
  const [rejectNote, setRejectNote] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const filtered =
    campusFilter === "all"
      ? items
      : items.filter((item) => item.campus?.id === campusFilter);

  async function handleApprove(id: string) {
    setLoadingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/approvals/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve" }),
      });
      if (!res.ok) throw new Error("Failed to approve");
      setItems((prev) => prev.filter((item) => item.id !== id));
      router.refresh();
    } catch {
      setError("Failed to approve item. Try again.");
    } finally {
      setLoadingId(null);
    }
  }

  async function handleReject(id: string) {
    if (!rejectNote.trim()) return;
    setLoadingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/approvals/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject", note: rejectNote.trim() }),
      });
      if (!res.ok) throw new Error("Failed to reject");
      setItems((prev) => prev.filter((item) => item.id !== id));
      setRejectingId(null);
      setRejectNote("");
      router.refresh();
    } catch {
      setError("Failed to reject item. Try again.");
    } finally {
      setLoadingId(null);
    }
  }

  async function handleBulkApprove() {
    if (!confirm(`Approve all ${filtered.length} pending item(s)?`)) return;
    setBulkLoading(true);
    setError(null);
    try {
      const body: { action: string; campusId?: string } = {
        action: "approve_all",
      };
      if (campusFilter !== "all") body.campusId = campusFilter;

      const res = await fetch("/api/admin/approvals/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Bulk approve failed");
      const json = await res.json();

      if (campusFilter === "all") {
        setItems([]);
      } else {
        setItems((prev) =>
          prev.filter((item) => item.campus?.id !== campusFilter)
        );
      }
      router.refresh();
    } catch {
      setError("Bulk approve failed. Try again.");
    } finally {
      setBulkLoading(false);
    }
  }

  function timeSince(iso: string) {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60_000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border px-6 py-16 text-center">
        <p className="text-base font-semibold">All clear 🎉</p>
        <p className="mt-1 text-sm text-muted-foreground">
          No items pending approval. Check back later.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Campus filter */}
        <div className="flex items-center gap-2">
          <Filter aria-hidden className="size-4 text-muted-foreground" />
          <select
            value={campusFilter}
            onChange={(e) => setCampusFilter(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
          >
            <option value="all">All campuses</option>
            {campuses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <span className="text-sm text-muted-foreground">
            {filtered.length} item{filtered.length !== 1 ? "s" : ""}
          </span>
        </div>

        {/* Bulk approve */}
        {filtered.length > 0 && (
          <Button
            size="sm"
            onClick={handleBulkApprove}
            disabled={bulkLoading}
          >
            {bulkLoading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <CheckCheck className="size-4" />
            )}
            <span className="ml-1.5">
              Approve all ({filtered.length})
            </span>
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Items list */}
      <ul className="space-y-4">
        {filtered.map((item) => (
          <li
            key={item.id}
            className="space-y-3 rounded-xl border border-border/70 p-4"
          >
            {/* Item header */}
            <div className="flex items-start gap-3">
              <span className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                <Image
                  src={
                    item.coverUrl ??
                    `https://picsum.photos/seed/${item.id}/160/160`
                  }
                  alt=""
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{item.title}</p>
                <p className="text-sm font-medium text-primary">
                  {formatPrice(item.price)}
                  <span className="ml-2 font-normal text-muted-foreground">
                    {item.condition.replace("_", " ")} · {item.category}
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Seller: {item.seller.name} ({item.seller.email})
                </p>
                {item.campus && (
                  <Badge variant="outline" className="mt-1 text-xs">
                    {item.campus.name}
                  </Badge>
                )}
              </div>
              <span
                suppressHydrationWarning
                className="shrink-0 text-xs text-muted-foreground"
              >
                {timeSince(item.createdAt)}
              </span>
            </div>

            {/* Description preview */}
            <div className="rounded-lg bg-muted/60 px-3 py-2">
              <p className="text-xs font-medium text-muted-foreground">
                Description
              </p>
              <p className="mt-1 line-clamp-3 text-sm whitespace-pre-wrap">
                {item.description}
              </p>
            </div>

            {/* Reject note input */}
            {rejectingId === item.id ? (
              <div className="space-y-2">
                <textarea
                  value={rejectNote}
                  onChange={(e) => setRejectNote(e.target.value)}
                  placeholder="Reason for rejection (shown to seller)..."
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                  rows={2}
                  autoFocus
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleReject(item.id)}
                    disabled={!rejectNote.trim() || loadingId === item.id}
                  >
                    {loadingId === item.id ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      "Confirm Reject"
                    )}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setRejectingId(null);
                      setRejectNote("");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              /* Action buttons */
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={() => handleApprove(item.id)}
                  disabled={loadingId === item.id}
                >
                  {loadingId === item.id ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Check className="size-4" />
                  )}
                  <span className="ml-1">Approve</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setRejectingId(item.id)}
                  disabled={loadingId === item.id}
                >
                  <X className="size-4" />
                  <span className="ml-1">Reject</span>
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
