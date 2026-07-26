"use client";

import { useState } from "react";
import { Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";

interface SkeletonConfig {
  shimmerEnabled: boolean;
  shimmerSpeed: string;
  shimmerStyle: string;
}

const SPEED_LABELS: Record<string, string> = {
  slow: "Slow (2.5s)",
  normal: "Normal (1.8s)",
  fast: "Fast (1.0s)",
};

export function SkeletonConfigForm({ initial }: { initial: SkeletonConfig }) {
  const [enabled, setEnabled] = useState(initial.shimmerEnabled);
  const [speed, setSpeed] = useState(initial.shimmerSpeed);
  const [style, setStyle] = useState(initial.shimmerStyle);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/admin/marketing/skeleton", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shimmerEnabled: enabled,
          shimmerSpeed: speed,
          shimmerStyle: style,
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
      setError("Network error. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Enable/Disable */}
      <div className="flex items-center justify-between rounded-xl border border-border/70 p-4">
        <div>
          <p className="text-sm font-semibold">Skeleton Loading</p>
          <p className="text-sm text-muted-foreground">
            Show shimmer placeholders while pages load
          </p>
        </div>
        <Switch checked={enabled} onCheckedChange={setEnabled} />
      </div>

      {/* Speed */}
      <div className="space-y-1.5">
        <Label>Shimmer Speed</Label>
        <div className="flex gap-2">
          {(["slow", "normal", "fast"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                speed === s
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:bg-muted"
              }`}
            >
              {SPEED_LABELS[s]}
            </button>
          ))}
        </div>
      </div>

      {/* Style */}
      <div className="space-y-1.5">
        <Label>Shimmer Style</Label>
        <div className="flex gap-2">
          {(["sweep", "pulse", "wave"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStyle(s)}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium capitalize transition-colors ${
                style === s
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:bg-muted"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Live Preview */}
      <div className="space-y-1.5">
        <Label>Preview</Label>
        <div className="rounded-xl border border-border/70 p-4">
          <div className="flex gap-4">
            {/* Card skeleton preview */}
            <div className="w-40 overflow-hidden rounded-xl border border-border/70 bg-card shadow-xs">
              <Skeleton className="aspect-[4/3] w-full rounded-none" />
              <div className="space-y-2 p-2.5">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-4 w-12 rounded" />
                  <Skeleton className="h-4 w-10 rounded-full" />
                </div>
                <Skeleton className="h-3 w-full rounded" />
                <Skeleton className="h-2.5 w-10 rounded" />
              </div>
            </div>
            {/* Text skeleton preview */}
            <div className="flex-1 space-y-3 pt-2">
              <Skeleton className="h-6 w-3/4 rounded" />
              <Skeleton className="h-4 w-full rounded" />
              <Skeleton className="h-4 w-5/6 rounded" />
              <Skeleton className="h-4 w-2/3 rounded" />
              <div className="flex gap-2 pt-2">
                <Skeleton className="h-8 w-20 rounded-full" />
                <Skeleton className="h-8 w-20 rounded-full" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button onClick={handleSave} disabled={saving}>
        <Save aria-hidden data-icon="inline-start" />
        {saving ? "Saving…" : saved ? "Saved ✓" : "Save changes"}
      </Button>
    </div>
  );
}
