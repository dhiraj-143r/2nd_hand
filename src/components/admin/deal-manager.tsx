"use client";

import { useState } from "react";
import { Plus, Save, Target } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface DealItem {
  id: string;
  badgeText: string;
  glowColor: string;
  expiresAt: string;
  active: boolean;
  campusId: string | null;
  itemId: string;
  itemTitle: string;
  itemPrice: number;
  itemStatus: string;
  itemImage: string | null;
}

interface Props {
  initial: DealItem[];
  campuses: { id: string; name: string }[];
}

export function DealManager({ initial, campuses }: Props) {
  const [deals, setDeals] = useState(initial);
  const [showCreate, setShowCreate] = useState(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Array<{
    id: string;
    title: string;
    price: number;
    image: string | null;
  }>>([]);
  const [searching, setSearching] = useState(false);
  const [selectedItem, setSelectedItem] = useState<typeof searchResults[0] | null>(null);

  // Create form
  const [badgeText, setBadgeText] = useState("🔥 HOT DEAL");
  const [glowColor, setGlowColor] = useState("#f59e0b");
  const [expiresAt, setExpiresAt] = useState("");
  const [campusId, setCampusId] = useState("ALL");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSearch() {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/items?q=${encodeURIComponent(searchQuery)}&status=ACTIVE&take=5`);
      const json = await res.json();
      if (json.success && json.data?.items) {
        setSearchResults(
          json.data.items.map((item: any) => ({
            id: item.id,
            title: item.title,
            price: item.price,
            image: item.images?.[0]?.url ?? null,
          }))
        );
      }
    } catch {} finally {
      setSearching(false);
    }
  }

  async function handleCreate() {
    if (!selectedItem || !expiresAt) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/marketing/deal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: selectedItem.id,
          badgeText,
          glowColor,
          expiresAt: new Date(expiresAt).toISOString(),
          campusId: campusId === "ALL" ? null : campusId,
          active: true,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Failed to create deal.");
        return;
      }
      // Refresh — the new deal is active and previous ones are deactivated
      const d = json.data.deal;
      setDeals((prev) => [
        {
          id: d.id,
          badgeText: d.badgeText,
          glowColor: d.glowColor,
          expiresAt: d.expiresAt,
          active: d.active,
          campusId: d.campusId,
          itemId: d.item.id,
          itemTitle: d.item.title,
          itemPrice: d.item.price,
          itemStatus: d.item.status,
          itemImage: d.item.images?.[0]?.url ?? null,
        },
        ...prev.map((deal) => ({ ...deal, active: false })),
      ]);
      setShowCreate(false);
      setSelectedItem(null);
      setSearchQuery("");
      setSearchResults([]);
    } catch {
      setError("Network error.");
    } finally {
      setCreating(false);
    }
  }

  const activeDeal = deals.find((d) => d.active && new Date(d.expiresAt) > new Date());

  return (
    <div className="space-y-5">
      {/* Current active deal */}
      {activeDeal ? (
        <div className="space-y-1.5">
          <Label>Current deal</Label>
          <div
            className="flex items-center gap-4 rounded-xl border p-4"
            style={{ borderColor: `${activeDeal.glowColor}40` }}
          >
            {activeDeal.itemImage && (
              <img
                src={activeDeal.itemImage}
                alt=""
                className="size-16 rounded-lg object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate font-semibold">{activeDeal.itemTitle}</p>
                <Badge variant="secondary" style={{ backgroundColor: `${activeDeal.glowColor}20`, color: activeDeal.glowColor }}>
                  {activeDeal.badgeText}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                ₹{Math.round(activeDeal.itemPrice / 100).toLocaleString("en-IN")}
                {" · "}Expires {new Date(activeDeal.expiresAt).toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-border bg-card/50 px-4 py-6 text-center text-sm text-muted-foreground">
          No active deal. Set one below.
        </p>
      )}

      {/* Deal history */}
      {deals.length > 0 && (
        <div className="space-y-1.5">
          <Label>History ({deals.length})</Label>
          <ul className="max-h-48 space-y-1.5 overflow-y-auto">
            {deals.map((d) => (
              <li key={d.id} className="flex items-center gap-3 rounded-lg bg-muted/30 px-3 py-2 text-sm">
                <span className={`size-2 shrink-0 rounded-full ${d.active ? "bg-green-500" : "bg-muted-foreground/30"}`} />
                <span className="truncate flex-1">{d.itemTitle}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {new Date(d.expiresAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Create new deal */}
      {showCreate ? (
        <div className="space-y-4 rounded-xl border border-border/70 p-4">
          <h3 className="text-sm font-semibold">New Deal of the Day</h3>

          {/* Item search */}
          <div className="space-y-1.5">
            <Label>Search item</Label>
            <div className="flex gap-2">
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title..."
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              />
              <Button variant="outline" onClick={handleSearch} disabled={searching}>
                {searching ? "…" : "Search"}
              </Button>
            </div>
          </div>

          {/* Search results */}
          {searchResults.length > 0 && (
            <ul className="space-y-1.5">
              {searchResults.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    className={`flex w-full items-center gap-3 rounded-lg border p-2 text-left transition-colors ${
                      selectedItem?.id === item.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                    }`}
                  >
                    {item.image && <img src={item.image} alt="" className="size-10 rounded-lg object-cover" />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{item.title}</p>
                      <p className="text-xs text-muted-foreground">₹{Math.round(item.price / 100)}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {selectedItem && (
            <p className="text-sm text-primary">Selected: {selectedItem.title}</p>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Badge text</Label>
              <Input value={badgeText} onChange={(e) => setBadgeText(e.target.value)} maxLength={50} />
            </div>
            <div className="space-y-1.5">
              <Label>Glow color</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={glowColor}
                  onChange={(e) => setGlowColor(e.target.value)}
                  className="size-9 cursor-pointer rounded-lg border border-border"
                />
                <Input value={glowColor} onChange={(e) => setGlowColor(e.target.value)} className="font-mono text-xs" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Expires at</Label>
              <Input
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Campus</Label>
              <Select value={campusId} onValueChange={(v) => setCampusId(v as string)}>
                <SelectTrigger className="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All campuses</SelectItem>
                  {campuses.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex gap-2">
            <Button onClick={handleCreate} disabled={creating || !selectedItem || !expiresAt}>
              <Target aria-hidden data-icon="inline-start" />
              {creating ? "Setting…" : "Set deal"}
            </Button>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
          </div>
        </div>
      ) : (
        <Button onClick={() => setShowCreate(true)}>
          <Plus aria-hidden data-icon="inline-start" />
          New deal
        </Button>
      )}
    </div>
  );
}
