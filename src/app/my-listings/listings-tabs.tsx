"use client";

/**
 * My Listings — status tabs + per-row action menus.
 * All mutations go through the JSON APIs, then router.refresh() re-renders
 * the server component with fresh data.
 */
import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  Clock,
  Eye,
  ImageOff,
  Loader2,
  MoreVertical,
  Pencil,
  RotateCcw,
  Tag,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatPrice, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

export type MyListing = {
  id: string;
  title: string;
  /** paise */
  price: number;
  status: "ACTIVE" | "RESERVED" | "SOLD" | "HIDDEN" | "PENDING_APPROVAL" | "REJECTED";
  createdAt: string;
  soldAt: string | null;
  coverUrl: string | null;
  favoritesCount: number;
  approvalNote?: string | null;
};

type SellerStatus = "ACTIVE" | "RESERVED" | "SOLD" | "PENDING_APPROVAL";

const TAB_CONFIG: {
  value: SellerStatus;
  label: string;
  emptyTitle: string;
  emptyBody: string;
}[] = [
  {
    value: "ACTIVE",
    label: "Active",
    emptyTitle: "Nothing for sale yet",
    emptyBody: "List something you no longer need — it takes under a minute.",
  },
  {
    value: "PENDING_APPROVAL",
    label: "Pending",
    emptyTitle: "No pending items",
    emptyBody: "Items awaiting admin review will show up here.",
  },
  {
    value: "RESERVED",
    label: "Reserved",
    emptyTitle: "No reserved items",
    emptyBody: "When a buyer commits, mark the item as reserved to hold it for them.",
  },
  {
    value: "SOLD",
    label: "Sold",
    emptyTitle: "No sales yet",
    emptyBody: "Sold items land here — your campus hustle scoreboard.",
  },
];

const STATUS_BADGE: Record<MyListing["status"], { label: string; className: string }> = {
  ACTIVE: { label: "Active", className: "bg-primary/10 text-primary" },
  RESERVED: { label: "Reserved", className: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  SOLD: { label: "Sold", className: "bg-muted text-muted-foreground" },
  HIDDEN: { label: "Hidden", className: "bg-destructive/10 text-destructive" },
  PENDING_APPROVAL: { label: "Pending Review", className: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  REJECTED: { label: "Rejected", className: "bg-destructive/10 text-destructive" },
};

async function apiRequest(path: string, init: RequestInit): Promise<string | null> {
  try {
    const res = await fetch(path, init);
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return json?.error?.message ?? "Something went wrong. Try again.";
    }
    return null;
  } catch {
    return "Network error. Check your connection and try again.";
  }
}

function ListingRow({ listing }: { listing: MyListing }) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const run = async (fn: () => Promise<string | null>) => {
    setPending(true);
    setError(null);
    const failure = await fn();
    if (failure) {
      setError(failure);
      setPending(false);
      return false;
    }
    router.refresh();
    setPending(false);
    return true;
  };

  const setStatus = (status: SellerStatus) =>
    run(() =>
      apiRequest(`/api/items/${listing.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      })
    );

  const deleteListing = async () => {
    const okDone = await run(() =>
      apiRequest(`/api/items/${listing.id}`, { method: "DELETE" })
    );
    if (okDone) setConfirmDelete(false);
  };

  const badge = STATUS_BADGE[listing.status];

  return (
    <li className="rounded-xl border border-border bg-card p-3">
      <div className="flex items-center gap-3">
        <Link
          href={`/items/${listing.id}`}
          className="relative block size-16 shrink-0 overflow-hidden rounded-lg bg-muted"
          aria-label={`View ${listing.title}`}
        >
          {listing.coverUrl ? (
            <Image
              src={listing.coverUrl}
              alt=""
              fill
              sizes="64px"
              className={cn("object-cover", listing.status === "SOLD" && "opacity-60 saturate-50")}
            />
          ) : (
            <span className="flex size-full items-center justify-center text-muted-foreground">
              <ImageOff className="size-5" aria-hidden />
            </span>
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-medium text-foreground">
              {listing.title}
            </p>
            <Badge className={cn("shrink-0 border-transparent", badge.className)} variant="outline">
              {badge.label}
            </Badge>
          </div>
          <p className="mt-0.5 text-sm font-semibold text-foreground tabular-nums">
            {formatPrice(listing.price)}
          </p>
          <p suppressHydrationWarning className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Eye className="size-3" aria-hidden />
              — views
            </span>
            <span aria-hidden>·</span>
            <span>
              {listing.status === "SOLD" && listing.soldAt
                ? `sold ${timeAgo(listing.soldAt)}`
                : `posted ${timeAgo(listing.createdAt)}`}
            </span>
          </p>
        </div>

        {/* Rejection note for rejected items */}
        {listing.status === "REJECTED" && listing.approvalNote && (
          <div className="ml-auto mr-10 shrink-0">
            <p className="max-w-[180px] rounded-md bg-destructive/10 px-2 py-1 text-xs text-destructive">
              {listing.approvalNote}
            </p>
          </div>
        )}

        {/* Pending indicator */}
        {listing.status === "PENDING_APPROVAL" && (
          <div className="ml-auto mr-10 shrink-0">
            <span className="inline-flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
              <Clock className="size-3" aria-hidden />
              Under review
            </span>
          </div>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Actions for ${listing.title}`}
                disabled={pending}
              />
            }
          >
            {pending ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <MoreVertical aria-hidden />
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem
              render={<Link href={`/sell/${listing.id}/edit`} />}
              disabled={listing.status === "HIDDEN" || listing.status === "PENDING_APPROVAL"}
            >
              <Pencil aria-hidden /> Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {listing.status !== "ACTIVE" && listing.status !== "HIDDEN" && (
              <DropdownMenuItem onClick={() => setStatus("ACTIVE")}>
                <RotateCcw aria-hidden /> Mark as Active
              </DropdownMenuItem>
            )}
            {listing.status === "ACTIVE" && (
              <DropdownMenuItem onClick={() => setStatus("RESERVED")}>
                <Tag aria-hidden /> Mark as Reserved
              </DropdownMenuItem>
            )}
            {listing.status !== "SOLD" && listing.status !== "HIDDEN" && (
              <DropdownMenuItem onClick={() => setStatus("SOLD")}>
                <BadgeCheck aria-hidden /> Mark as Sold
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(true)}>
              <Trash2 aria-hidden /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      )}

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete this listing?</DialogTitle>
            <DialogDescription>
              &ldquo;{listing.title}&rdquo; and its photos will be removed
              permanently. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button variant="destructive" onClick={deleteListing} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Trash2 aria-hidden />}
              Delete listing
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </li>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center">
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">{body}</p>
      <Button className="mt-4" render={<Link href="/sell" />}>
        Sell something
      </Button>
    </div>
  );
}

export function ListingsTabs({ listings }: { listings: MyListing[] }) {
  // Hidden (moderation) items still surface — in the Active tab with a badge —
  // so sellers aren't left wondering where their listing went.
  const byTab = (tab: SellerStatus) =>
    listings.filter((l) => {
      if (tab === "ACTIVE") return l.status === "ACTIVE" || l.status === "HIDDEN" || l.status === "REJECTED";
      if (tab === "PENDING_APPROVAL") return l.status === "PENDING_APPROVAL";
      return l.status === tab;
    });

  return (
    <Tabs defaultValue="ACTIVE">
      <TabsList className="w-full">
        {TAB_CONFIG.map((tab) => {
          const count = byTab(tab.value).length;
          return (
            <TabsTrigger key={tab.value} value={tab.value}>
              {tab.label}
              {count > 0 && (
                <span className="rounded-full bg-muted-foreground/15 px-1.5 text-[11px] tabular-nums">
                  {count}
                </span>
              )}
            </TabsTrigger>
          );
        })}
      </TabsList>

      {TAB_CONFIG.map((tab) => {
        const rows = byTab(tab.value);
        return (
          <TabsContent key={tab.value} value={tab.value} className="mt-3">
            {rows.length === 0 ? (
              <EmptyState title={tab.emptyTitle} body={tab.emptyBody} />
            ) : (
              <ul className="space-y-2">
                {rows.map((listing) => (
                  <ListingRow key={listing.id} listing={listing} />
                ))}
              </ul>
            )}
          </TabsContent>
        );
      })}
    </Tabs>
  );
}
