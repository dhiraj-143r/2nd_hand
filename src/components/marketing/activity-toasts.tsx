"use client";

import { useEffect, useRef, useState } from "react";
import { Package, ShoppingBag, UserPlus, X } from "lucide-react";

interface ActivityEvent {
  type: "new_listing" | "item_sold" | "signup";
  text: string;
  at: string;
}

interface ActivityConfig {
  enabled: boolean;
  types: string[];
  intervalSec: number;
  maxPerSession: number;
  events: ActivityEvent[];
}

const ICONS = {
  new_listing: Package,
  item_sold: ShoppingBag,
  signup: UserPlus,
} as const;

const COLORS = {
  new_listing: "#22c55e",
  item_sold: "#f59e0b",
  signup: "#3b82f6",
} as const;

/**
 * Floating activity toasts that show real marketplace events.
 * Appear at the bottom-left, auto-dismiss after 4 seconds.
 * Respects admin-configured toggle, types, interval, and max-per-session.
 */
export function ActivityToasts() {
  const [toast, setToast] = useState<ActivityEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const shownCount = useRef(0);
  const eventIndex = useRef(0);
  const configRef = useRef<ActivityConfig | null>(null);

  useEffect(() => {
    fetch("/api/marketing/public")
      .then((r) => r.json())
      .then((json) => {
        if (!json.success) return;
        const activity = json.data.activity as ActivityConfig;
        if (!activity.enabled || activity.events.length === 0) return;
        configRef.current = activity;

        // Start showing toasts after initial delay
        const firstDelay = setTimeout(() => showNext(), 3000);
        return () => clearTimeout(firstDelay);
      })
      .catch(() => {});
  }, []);

  function showNext() {
    const config = configRef.current;
    if (!config || shownCount.current >= config.maxPerSession) return;

    const filtered = config.events.filter((e) =>
      config.types.includes(e.type)
    );
    if (filtered.length === 0) return;

    const event = filtered[eventIndex.current % filtered.length];
    eventIndex.current++;
    shownCount.current++;

    setToast(event);
    setVisible(true);

    // Auto-hide after 4 seconds
    setTimeout(() => {
      setVisible(false);
      // Schedule next toast
      setTimeout(() => {
        if (shownCount.current < (configRef.current?.maxPerSession ?? 10)) {
          showNext();
        }
      }, (config.intervalSec ?? 15) * 1000);
    }, 4000);
  }

  function handleDismiss() {
    setVisible(false);
  }

  if (!toast) return null;

  const Icon = ICONS[toast.type] ?? Package;
  const color = COLORS[toast.type] ?? "#22c55e";

  return (
    <div
      className="fixed bottom-24 left-4 z-50 max-w-xs transition-all duration-500 md:bottom-6"
      style={{
        transform: visible ? "translateX(0)" : "translateX(-120%)",
        opacity: visible ? 1 : 0,
      }}
    >
      <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-card/95 px-4 py-3 shadow-lg backdrop-blur">
        <span
          className="mt-0.5 grid size-8 shrink-0 place-content-center rounded-lg"
          style={{ backgroundColor: `${color}20`, color }}
        >
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium leading-snug">{toast.text}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Just now</p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className="shrink-0 rounded-full p-1 text-muted-foreground hover:text-foreground"
          aria-label="Dismiss"
        >
          <X className="size-3" />
        </button>
      </div>
    </div>
  );
}
