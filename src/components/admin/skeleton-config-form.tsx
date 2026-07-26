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
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Live Preview</Label>
          <span className="text-xs text-muted-foreground">
            {enabled ? `${style.toUpperCase()} · ${SPEED_LABELS[speed]}` : "Disabled"}
          </span>
        </div>
        <div className="rounded-xl border border-border/70 bg-card/60 p-5 shadow-inner">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            {/* Card skeleton preview */}
            <div className="w-full shrink-0 overflow-hidden rounded-xl border border-border/80 bg-card shadow-xs sm:w-44">
              <div
                className={`aspect-[4/3] w-full ${!enabled ? "bg-muted" : ""}`}
                data-slot="skeleton"
                style={{
                  animationDuration: speed === "slow" ? "2.5s" : speed === "fast" ? "1.0s" : "1.8s",
                  animationPlayState: enabled ? "running" : "paused",
                  animationName: style === "pulse" ? "pulse" : "shimmer",
                  opacity: enabled ? 1 : 0.4,
                }}
              />
              <div className="space-y-2.5 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className="h-4 w-16 rounded-md"
                    data-slot="skeleton"
                    style={{
                      animationDuration: speed === "slow" ? "2.5s" : speed === "fast" ? "1.0s" : "1.8s",
                      animationPlayState: enabled ? "running" : "paused",
                      animationName: style === "pulse" ? "pulse" : "shimmer",
                      opacity: enabled ? 1 : 0.4,
                    }}
                  />
                  <div
                    className="h-4 w-12 rounded-full"
                    data-slot="skeleton"
                    style={{
                      animationDuration: speed === "slow" ? "2.5s" : speed === "fast" ? "1.0s" : "1.8s",
                      animationPlayState: enabled ? "running" : "paused",
                      animationName: style === "pulse" ? "pulse" : "shimmer",
                      opacity: enabled ? 1 : 0.4,
                    }}
                  />
                </div>
                <div
                  className="h-3.5 w-full rounded-md"
                  data-slot="skeleton"
                  style={{
                    animationDuration: speed === "slow" ? "2.5s" : speed === "fast" ? "1.0s" : "1.8s",
                    animationPlayState: enabled ? "running" : "paused",
                    animationName: style === "pulse" ? "pulse" : "shimmer",
                    opacity: enabled ? 1 : 0.4,
                  }}
                />
              </div>
            </div>

            {/* Text & Content preview */}
            <div className="flex-1 space-y-3 pt-1">
              <div
                className="h-6 w-3/4 rounded-md"
                data-slot="skeleton"
                style={{
                  animationDuration: speed === "slow" ? "2.5s" : speed === "fast" ? "1.0s" : "1.8s",
                  animationPlayState: enabled ? "running" : "paused",
                  animationName: style === "pulse" ? "pulse" : "shimmer",
                  opacity: enabled ? 1 : 0.4,
                }}
              />
              <div
                className="h-4 w-full rounded-md"
                data-slot="skeleton"
                style={{
                  animationDuration: speed === "slow" ? "2.5s" : speed === "fast" ? "1.0s" : "1.8s",
                  animationPlayState: enabled ? "running" : "paused",
                  animationName: style === "pulse" ? "pulse" : "shimmer",
                  opacity: enabled ? 1 : 0.4,
                }}
              />
              <div
                className="h-4 w-5/6 rounded-md"
                data-slot="skeleton"
                style={{
                  animationDuration: speed === "slow" ? "2.5s" : speed === "fast" ? "1.0s" : "1.8s",
                  animationPlayState: enabled ? "running" : "paused",
                  animationName: style === "pulse" ? "pulse" : "shimmer",
                  opacity: enabled ? 1 : 0.4,
                }}
              />
              <div className="flex gap-2 pt-2">
                <div
                  className="h-9 w-24 rounded-full"
                  data-slot="skeleton"
                  style={{
                    animationDuration: speed === "slow" ? "2.5s" : speed === "fast" ? "1.0s" : "1.8s",
                    animationPlayState: enabled ? "running" : "paused",
                    animationName: style === "pulse" ? "pulse" : "shimmer",
                    opacity: enabled ? 1 : 0.4,
                  }}
                />
                <div
                  className="h-9 w-24 rounded-full"
                  data-slot="skeleton"
                  style={{
                    animationDuration: speed === "slow" ? "2.5s" : speed === "fast" ? "1.0s" : "1.8s",
                    animationPlayState: enabled ? "running" : "paused",
                    animationName: style === "pulse" ? "pulse" : "shimmer",
                    opacity: enabled ? 1 : 0.4,
                  }}
                />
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
