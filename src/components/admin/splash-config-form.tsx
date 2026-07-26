"use client";

import { useState } from "react";
import { Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";

interface SplashConfig {
  splashEnabled: boolean;
  splashLogoUrl: string | null;
  splashTagline: string;
  splashBgColor: string;
  splashAccentColor: string;
  splashDurationMs: number;
  splashAnimation: string;
}

export function SplashConfigForm({ initial }: { initial: SplashConfig }) {
  const [enabled, setEnabled] = useState(initial.splashEnabled);
  const [logoUrl, setLogoUrl] = useState(initial.splashLogoUrl ?? "");
  const [tagline, setTagline] = useState(initial.splashTagline);
  const [bgColor, setBgColor] = useState(initial.splashBgColor);
  const [accentColor, setAccentColor] = useState(initial.splashAccentColor);
  const [duration, setDuration] = useState(initial.splashDurationMs);
  const [animation, setAnimation] = useState(initial.splashAnimation);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/admin/marketing/splash", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          splashEnabled: enabled,
          splashLogoUrl: logoUrl.trim() || null,
          splashTagline: tagline,
          splashBgColor: bgColor,
          splashAccentColor: accentColor,
          splashDurationMs: duration,
          splashAnimation: animation,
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
          <p className="text-sm font-semibold">Splash Screen</p>
          <p className="text-sm text-muted-foreground">Show animated splash on app launch</p>
        </div>
        <Switch checked={enabled} onCheckedChange={setEnabled} />
      </div>

      {/* Logo URL */}
      <div className="space-y-1.5">
        <Label htmlFor="logo-url">Logo URL <span className="font-normal text-muted-foreground">(optional)</span></Label>
        <Input
          id="logo-url"
          value={logoUrl}
          onChange={(e) => setLogoUrl(e.target.value)}
          placeholder="https://example.com/logo.png"
        />
        <p className="text-xs text-muted-foreground">Falls back to the default FARZii logo</p>
      </div>

      {/* Tagline */}
      <div className="space-y-1.5">
        <Label htmlFor="tagline">Tagline</Label>
        <Input
          id="tagline"
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          maxLength={100}
          placeholder="Buy. Sell. Repeat."
        />
      </div>

      {/* Colors */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="bg-color">Background Color</Label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              id="bg-color"
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              className="size-9 cursor-pointer rounded-lg border border-border"
            />
            <Input
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              className="flex-1 font-mono text-xs"
              maxLength={7}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="accent-color">Accent Color</Label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              id="accent-color"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="size-9 cursor-pointer rounded-lg border border-border"
            />
            <Input
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="flex-1 font-mono text-xs"
              maxLength={7}
            />
          </div>
        </div>
      </div>

      {/* Duration */}
      <div className="space-y-1.5">
        <Label>Duration: {(duration / 1000).toFixed(1)}s</Label>
        <Slider
          value={[duration]}
          onValueChange={(v) => setDuration(Array.isArray(v) ? v[0] : v)}
          min={500}
          max={5000}
          step={100}
        />
        <p className="text-xs text-muted-foreground">500ms – 5000ms</p>
      </div>

      {/* Animation Style */}
      <div className="space-y-1.5">
        <Label>Animation Style</Label>
        <div className="flex gap-2">
          {(["typewriter", "fade", "bounce"] as const).map((style) => (
            <button
              key={style}
              type="button"
              onClick={() => setAnimation(style)}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium capitalize transition-colors ${
                animation === style
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:bg-muted"
              }`}
            >
              {style}
            </button>
          ))}
        </div>
      </div>

      {/* Live Preview */}
      <div className="space-y-1.5">
        <Label>Preview</Label>
        <div
          className="relative flex items-center justify-center gap-3 rounded-xl p-8"
          style={{ backgroundColor: bgColor }}
        >
          <span
            className="flex size-10 items-center justify-center rounded-xl text-lg font-extrabold"
            style={{ backgroundColor: accentColor, color: bgColor }}
          >
            F
          </span>
          <span className="text-2xl font-bold tracking-tight text-white">
            FARZ<span style={{ color: accentColor }}>ii</span>
          </span>
          <p className="absolute bottom-2 text-xs text-white/60">{tagline}</p>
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
