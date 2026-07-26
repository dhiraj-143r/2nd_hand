"use client";

import { useState } from "react";
import { Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";

const EVENT_TYPES = [
  { value: "new_listing", label: "New listing posted", emoji: "📦" },
  { value: "item_sold", label: "Item sold", emoji: "🤝" },
  { value: "signup", label: "New user signup", emoji: "👤" },
  { value: "price_drop", label: "Price drop", emoji: "📉" },
  { value: "favorited", label: "Item favorited", emoji: "❤️" },
];

interface Props {
  initial: {
    enabled: boolean;
    types: string[];
    interval: number;
    max: number;
  };
}

export function ActivityConfigForm({ initial }: Props) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [types, setTypes] = useState(initial.types);
  const [interval, setInterval] = useState(initial.interval);
  const [max, setMax] = useState(initial.max);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleType(value: string) {
    setTypes((prev) =>
      prev.includes(value) ? prev.filter((t) => t !== value) : [...prev, value]
    );
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/admin/marketing/activity", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activityToastsEnabled: enabled,
          activityToastTypes: types,
          activityToastInterval: interval,
          activityToastMax: max,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Failed to save.");
        return;
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("Network error.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Master toggle */}
      <div className="flex items-center justify-between rounded-xl border border-border/70 p-4">
        <div>
          <p className="text-sm font-semibold">Activity Toasts</p>
          <p className="text-sm text-muted-foreground">
            Show floating notifications of marketplace activity
          </p>
        </div>
        <Switch checked={enabled} onCheckedChange={setEnabled} />
      </div>

      {/* Event types */}
      <div className="space-y-2">
        <Label>Event types to display</Label>
        <div className="space-y-2">
          {EVENT_TYPES.map((et) => (
            <Label
              key={et.value}
              className="flex cursor-pointer items-center gap-3 rounded-lg border border-border/70 px-3 py-2.5 text-sm font-normal transition-colors hover:bg-muted/50"
            >
              <Checkbox
                checked={types.includes(et.value)}
                onCheckedChange={() => toggleType(et.value)}
              />
              <span>{et.emoji}</span>
              <span>{et.label}</span>
            </Label>
          ))}
        </div>
      </div>

      {/* Interval */}
      <div className="space-y-1.5">
        <Label>Display interval: {interval}s</Label>
        <Slider
          value={[interval]}
          onValueChange={(v) => setInterval(Array.isArray(v) ? v[0] : v)}
          min={5}
          max={120}
          step={5}
        />
        <p className="text-xs text-muted-foreground">
          Seconds between each toast (5s – 120s)
        </p>
      </div>

      {/* Max per session */}
      <div className="space-y-1.5">
        <Label htmlFor="toast-max">Max per session</Label>
        <Input
          id="toast-max"
          type="number"
          value={max}
          onChange={(e) => setMax(Number(e.target.value))}
          min={1}
          max={50}
          className="w-24"
        />
        <p className="text-xs text-muted-foreground">
          Prevents notification fatigue (1 – 50)
        </p>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button onClick={handleSave} disabled={saving}>
        <Save aria-hidden data-icon="inline-start" />
        {saving ? "Saving…" : saved ? "Saved ✓" : "Save changes"}
      </Button>
    </div>
  );
}
