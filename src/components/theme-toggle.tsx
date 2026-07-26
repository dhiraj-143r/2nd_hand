"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

/**
 * Animated theme toggle with smooth sun ↔ moon transition.
 * Uses rotation + scale animation on switch.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => setMounted(true), []);

  function handleToggle() {
    setIsAnimating(true);
    // Start the animation, then toggle after a brief delay
    setTimeout(() => {
      setTheme(resolvedTheme === "dark" ? "light" : "dark");
      setTimeout(() => setIsAnimating(false), 300);
    }, 150);
  }

  const isDark = resolvedTheme === "dark";

  // Avoid hydration mismatch
  if (!mounted) {
    return (
      <Button variant="ghost" size="icon" aria-label="Toggle theme">
        <span className="size-5" />
      </Button>
    );
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
      onClick={handleToggle}
      className="relative overflow-hidden"
    >
      {/* Sun icon */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="absolute size-5 transition-all duration-500 ease-in-out"
        style={{
          transform: isDark
            ? "rotate(-90deg) scale(0)"
            : isAnimating
              ? "rotate(180deg) scale(1.2)"
              : "rotate(0deg) scale(1)",
          opacity: isDark ? 0 : 1,
        }}
        aria-hidden
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2" />
        <path d="M12 20v2" />
        <path d="m4.93 4.93 1.41 1.41" />
        <path d="m17.66 17.66 1.41 1.41" />
        <path d="M2 12h2" />
        <path d="M20 12h2" />
        <path d="m6.34 17.66-1.41 1.41" />
        <path d="m19.07 4.93-1.41 1.41" />
      </svg>

      {/* Moon icon */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="absolute size-5 transition-all duration-500 ease-in-out"
        style={{
          transform: isDark
            ? isAnimating
              ? "rotate(180deg) scale(1.2)"
              : "rotate(0deg) scale(1)"
            : "rotate(90deg) scale(0)",
          opacity: isDark ? 1 : 0,
        }}
        aria-hidden
      >
        <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        <path d="M19 3v4" />
        <path d="M21 5h-4" />
      </svg>
    </Button>
  );
}
