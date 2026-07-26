"use client";

import { useEffect, useState } from "react";

/**
 * Client-side countdown timer for Deal of the Day.
 * Shows days/hours/minutes/seconds remaining.
 */
export function DealCountdown({
  expiresAt,
  glowColor,
}: {
  expiresAt: string;
  glowColor: string;
}) {
  const [timeLeft, setTimeLeft] = useState(() => calcTimeLeft(expiresAt));

  useEffect(() => {
    const t = setInterval(() => {
      setTimeLeft(calcTimeLeft(expiresAt));
    }, 1000);
    return () => clearInterval(t);
  }, [expiresAt]);

  if (timeLeft.total <= 0) {
    return (
      <p className="text-sm font-medium text-muted-foreground">Deal expired</p>
    );
  }

  const segments = [
    { value: timeLeft.hours, label: "h" },
    { value: timeLeft.minutes, label: "m" },
    { value: timeLeft.seconds, label: "s" },
  ];

  // Add days if > 0
  if (timeLeft.days > 0) {
    segments.unshift({ value: timeLeft.days, label: "d" });
  }

  return (
    <div className="flex items-center gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">Ends in</span>
      <div className="flex gap-1">
        {segments.map((seg) => (
          <span
            key={seg.label}
            className="inline-flex items-baseline gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-bold tabular-nums"
            style={{
              backgroundColor: `${glowColor}20`,
              color: glowColor,
            }}
          >
            {String(seg.value).padStart(2, "0")}
            <span className="text-[10px] font-medium opacity-70">{seg.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function calcTimeLeft(expiresAt: string) {
  const total = Math.max(0, new Date(expiresAt).getTime() - Date.now());
  return {
    total,
    days: Math.floor(total / (1000 * 60 * 60 * 24)),
    hours: Math.floor((total / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((total / (1000 * 60)) % 60),
    seconds: Math.floor((total / 1000) % 60),
  };
}
