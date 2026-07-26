"use client";

import { useState } from "react";
import { Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

const CATEGORY_KEYS = [
  { slug: "books", label: "📚 Books" },
  { slug: "electronics", label: "📱 Electronics" },
  { slug: "cycle", label: "🚲 Cycle" },
  { slug: "furniture", label: "🪑 Furniture" },
  { slug: "kitchen", label: "🍳 Kitchen" },
  { slug: "sports", label: "💪 Sports" },
  { slug: "apparel", label: "👕 Apparel" },
  { slug: "stationery", label: "✏️ Stationery" },
  { slug: "other", label: "📦 Other" },
];

const DEFAULT_COLORS: Record<string, string> = {
  books: "#3b82f6",
  electronics: "#8b5cf6",
  cycle: "#10b981",
  furniture: "#f59e0b",
  kitchen: "#ef4444",
  sports: "#06b6d4",
  apparel: "#ec4899",
  stationery: "#f97316",
  other: "#6b7280",
};

interface CategoryConfig {
  categoryAnimEnabled: boolean;
  categoryAnimStyle: string;
  categoryColors: Record<string, string> | null;
}

export function CategoryConfigForm({ initial }: { initial: CategoryConfig }) {
  const [enabled, setEnabled] = useState(initial.categoryAnimEnabled);
  const [animStyle, setAnimStyle] = useState(initial.categoryAnimStyle);
  const [colors, setColors] = useState<Record<string, string>>(
    (initial.categoryColors as Record<string, string>) ?? DEFAULT_COLORS
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateColor(slug: string, hex: string) {
    setColors((prev) => ({ ...prev, [slug]: hex }));
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/admin/marketing/categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryAnimEnabled: enabled,
          categoryAnimStyle: animStyle,
          categoryColors: colors,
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
          <p className="text-sm font-semibold">Animated Icons</p>
          <p className="text-sm text-muted-foreground">
            Bounce/pulse icons on hover in category chips
          </p>
        </div>
        <Switch checked={enabled} onCheckedChange={setEnabled} />
      </div>

      {/* Animation Style */}
      <div className="space-y-1.5">
        <Label>Animation Style</Label>
        <div className="flex gap-2">
          {(["bounce", "pulse", "none"] as const).map((style) => (
            <button
              key={style}
              type="button"
              onClick={() => setAnimStyle(style)}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium capitalize transition-colors ${
                animStyle === style
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:bg-muted"
              }`}
            >
              {style}
            </button>
          ))}
        </div>
      </div>

      {/* Per-category colors */}
      <div className="space-y-3">
        <Label>Category Icon Colors</Label>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {CATEGORY_KEYS.map(({ slug, label }) => (
            <div
              key={slug}
              className="flex items-center gap-3 rounded-lg border border-border/70 p-2.5"
            >
              <input
                type="color"
                value={colors[slug] ?? DEFAULT_COLORS[slug]}
                onChange={(e) => updateColor(slug, e.target.value)}
                className="size-8 cursor-pointer rounded-lg border border-border"
              />
              <span className="flex-1 text-sm font-medium">{label}</span>
              <Input
                value={colors[slug] ?? DEFAULT_COLORS[slug]}
                onChange={(e) => updateColor(slug, e.target.value)}
                className="w-24 font-mono text-xs"
                maxLength={7}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Preview */}
      <div className="space-y-1.5">
        <Label>Preview</Label>
        <div className="flex flex-wrap gap-2 rounded-xl border border-border/70 p-4">
          {CATEGORY_KEYS.map(({ slug, label }) => {
            const color = colors[slug] ?? DEFAULT_COLORS[slug];
            return (
              <span
                key={slug}
                className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium"
              >
                <span
                  className="flex size-6 items-center justify-center rounded-full text-xs"
                  style={{ backgroundColor: `${color}20`, color }}
                >
                  ●
                </span>
                {label.split(" ")[1]}
              </span>
            );
          })}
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
