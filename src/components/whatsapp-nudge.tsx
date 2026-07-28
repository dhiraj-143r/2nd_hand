"use client";

/**
 * WhatsApp number nudge — a gentle, **completely optional** prompt that asks
 * users to add their WhatsApp number in exchange for instant alerts.
 *
 * Rules:
 * - NEVER blocks any user flow — always dismissible with one tap.
 * - Remembers dismissals in localStorage so it doesn't nag.
 * - Saves directly to /api/profile (same endpoint as the profile form).
 * - Collapses into a small "✅ Alerts enabled!" confirmation after save.
 */
import { useCallback, useEffect, useState } from "react";
import { MessageCircle, X, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface WhatsappNudgeProps {
  /** Visual variant: "card" for standalone blocks, "inline" for slim banners */
  variant?: "card" | "inline";
  /** Value hook text shown as the headline */
  hook: string;
  /** localStorage key used to persist dismissals */
  dismissKey: string;
  /** Called after the user successfully saves their number */
  onSaved?: () => void;
  className?: string;
}

/** Normalise a raw phone string to digits-only (with optional +). */
function normalisePhone(raw: string): string {
  return raw.replace(/[^\d+]/g, "");
}

export function WhatsappNudge({
  variant = "card",
  hook,
  dismissKey,
  onSaved,
  className,
}: WhatsappNudgeProps) {
  const [dismissed, setDismissed] = useState(true); // hidden by default until hydration
  const [phone, setPhone] = useState("+91 ");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // On mount: check if previously dismissed
  useEffect(() => {
    const wasDismissed = localStorage.getItem(dismissKey) === "1";
    setDismissed(wasDismissed);
  }, [dismissKey]);

  const dismiss = useCallback(() => {
    setDismissed(true);
    localStorage.setItem(dismissKey, "1");
  }, [dismissKey]);

  const save = useCallback(async () => {
    const cleaned = normalisePhone(phone);
    // Basic validation: at least 10 digits (with or without +91 prefix)
    const digitsOnly = cleaned.replace("+", "");
    if (digitsOnly.length < 10) {
      setError("Please enter a valid 10-digit number");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleaned, whatsappOptIn: true }),
      });
      const body = await res.json();
      if (body.success) {
        setSaved(true);
        onSaved?.();
        // Auto-collapse after 3 seconds
        setTimeout(() => setDismissed(true), 3000);
      } else {
        setError(body.error?.fields?.phone ?? body.error?.message ?? "Could not save. Try again.");
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setSaving(false);
    }
  }, [phone, onSaved]);

  // Don't render if dismissed or already saved and collapsed
  if (dismissed && !saved) return null;

  // Success state
  if (saved) {
    return (
      <div
        className={cn(
          "flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-green-700 dark:text-green-400",
          variant === "card"
            ? "border border-green-200 bg-green-50 dark:border-green-800/50 dark:bg-green-950/30"
            : "bg-green-50/80 dark:bg-green-950/20",
          className
        )}
      >
        <Check className="size-4 shrink-0" />
        WhatsApp alerts enabled! You&apos;ll get pinged instantly.
      </div>
    );
  }

  // Card variant — prominent block with icon
  if (variant === "card") {
    return (
      <div
        className={cn(
          "relative rounded-xl border border-border bg-card p-4",
          className
        )}
      >
        {/* Dismiss X */}
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          className="absolute top-2.5 right-2.5 rounded-full p-1 text-muted-foreground/60 transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" />
        </button>

        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
            <MessageCircle className="size-4.5 text-green-600 dark:text-green-400" />
          </div>
          <div className="min-w-0 flex-1 space-y-2.5">
            <p className="text-sm font-semibold text-foreground pr-6">{hook}</p>
            <div className="flex gap-2">
              <Input
                type="tel"
                inputMode="numeric"
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-9 flex-1 text-sm"
                maxLength={16}
              />
              <Button
                size="sm"
                onClick={save}
                disabled={saving}
                className="h-9 shrink-0"
              >
                {saving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  "Enable alerts"
                )}
              </Button>
            </div>
            {error && (
              <p className="text-xs text-destructive">{error}</p>
            )}
            <p className="text-[0.6875rem] text-muted-foreground">
              Never shared with anyone. Manage anytime in your profile.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Inline variant — slim banner
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-lg border border-border/60 bg-accent/50 px-3 py-2.5",
        className
      )}
    >
      <MessageCircle className="size-4 shrink-0 text-green-600 dark:text-green-400" />
      <span className="text-xs font-medium text-foreground">{hook}</span>
      <div className="flex flex-1 items-center gap-1.5 min-w-[200px]">
        <Input
          type="tel"
          inputMode="numeric"
          placeholder="+91 98765 43210"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="h-8 flex-1 text-xs"
          maxLength={16}
        />
        <Button size="sm" onClick={save} disabled={saving} className="h-8 text-xs shrink-0">
          {saving ? <Loader2 className="size-3.5 animate-spin" /> : "Save"}
        </Button>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="ml-auto rounded-full p-1 text-muted-foreground/60 transition-colors hover:bg-muted hover:text-foreground"
      >
        <X className="size-3.5" />
      </button>
      {error && (
        <p className="w-full text-xs text-destructive">{error}</p>
      )}
    </div>
  );
}
