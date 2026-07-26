"use client";

import { useState } from "react";
import { Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface ThemeConfig {
  themeToggleAnimated: boolean;
  themeToggleStyle: string;
  defaultTheme: string;
  themeToggleVisible: boolean;
}

export function ThemeConfigForm({ initial }: { initial: ThemeConfig }) {
  const [animated, setAnimated] = useState(initial.themeToggleAnimated);
  const [style, setStyle] = useState(initial.themeToggleStyle);
  const [defaultTheme, setDefaultTheme] = useState(initial.defaultTheme);
  const [visible, setVisible] = useState(initial.themeToggleVisible);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/admin/marketing/theme", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          themeToggleAnimated: animated,
          themeToggleStyle: style,
          defaultTheme,
          themeToggleVisible: visible,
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
      {/* Show/Hide Toggle */}
      <div className="flex items-center justify-between rounded-xl border border-border/70 p-4">
        <div>
          <p className="text-sm font-semibold">Theme Toggle Visible</p>
          <p className="text-sm text-muted-foreground">
            Show the sun/moon toggle in the navbar
          </p>
        </div>
        <Switch checked={visible} onCheckedChange={setVisible} />
      </div>

      {/* Animated */}
      <div className="flex items-center justify-between rounded-xl border border-border/70 p-4">
        <div>
          <p className="text-sm font-semibold">Animated Transition</p>
          <p className="text-sm text-muted-foreground">
            Smooth spin/flip animation when switching themes
          </p>
        </div>
        <Switch checked={animated} onCheckedChange={setAnimated} />
      </div>

      {/* Animation Style */}
      <div className="space-y-1.5">
        <Label>Animation Style</Label>
        <div className="flex gap-2">
          {(["spin", "flip", "fade"] as const).map((s) => (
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

      {/* Default Theme */}
      <div className="space-y-1.5">
        <Label>Default Theme</Label>
        <p className="text-xs text-muted-foreground">
          The theme new visitors see before they change it
        </p>
        <div className="flex gap-2">
          {(["system", "light", "dark"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setDefaultTheme(t)}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium capitalize transition-colors ${
                defaultTheme === t
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:bg-muted"
              }`}
            >
              {t === "system" ? "🖥️ System" : t === "light" ? "☀️ Light" : "🌙 Dark"}
            </button>
          ))}
        </div>
      </div>

      {/* Preview */}
      <div className="space-y-1.5">
        <Label>Preview</Label>
        <div className="flex items-center justify-center gap-6 rounded-xl border border-border/70 p-6">
          <div className="flex flex-col items-center gap-2">
            <div className="flex size-12 items-center justify-center rounded-lg border border-border bg-card">
              <span className="text-2xl">☀️</span>
            </div>
            <span className="text-xs text-muted-foreground">Light</span>
          </div>
          <div className="text-2xl">
            {animated ? (style === "spin" ? "🔄" : style === "flip" ? "↕️" : "✨") : "→"}
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="flex size-12 items-center justify-center rounded-lg border border-border bg-foreground">
              <span className="text-2xl">🌙</span>
            </div>
            <span className="text-xs text-muted-foreground">Dark</span>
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
