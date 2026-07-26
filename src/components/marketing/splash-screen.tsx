"use client";

import { useEffect, useState } from "react";

/**
 * Animated splash screen shown on first app render.
 * Displays the FARZii logo with a typewriter/fade/bounce animation,
 * then auto-dismisses. Only shows once per session.
 */
interface SplashConfig {
  enabled: boolean;
  logoUrl: string | null;
  tagline: string;
  bgColor: string;
  accentColor: string;
  durationMs: number;
  animation: "typewriter" | "fade" | "bounce";
}

export function SplashScreen() {
  const [config, setConfig] = useState<SplashConfig | null>(null);
  const [visible, setVisible] = useState(false);
  const [animPhase, setAnimPhase] = useState<"enter" | "show" | "exit">("enter");
  const [typedChars, setTypedChars] = useState(0);

  useEffect(() => {
    // Only show once per session.
    if (sessionStorage.getItem("farzii-splash-shown")) return;

    fetch("/api/marketing/public")
      .then((r) => r.json())
      .then((json) => {
        if (!json.success || !json.data.splash.enabled) return;
        const splash = json.data.splash as SplashConfig;
        setConfig(splash);
        setVisible(true);
        sessionStorage.setItem("farzii-splash-shown", "1");

        // Animation phases
        setTimeout(() => setAnimPhase("show"), 200);
        setTimeout(() => setAnimPhase("exit"), splash.durationMs - 400);
        setTimeout(() => setVisible(false), splash.durationMs);
      })
      .catch(() => {});
  }, []);

  // Typewriter effect
  useEffect(() => {
    if (!config || animPhase !== "show" || config.animation !== "typewriter") return;
    const text = config.tagline;
    if (typedChars >= text.length) return;
    const t = setTimeout(() => setTypedChars((c) => c + 1), 50);
    return () => clearTimeout(t);
  }, [config, animPhase, typedChars]);

  if (!visible || !config) return null;

  const brandName = "FARZii";
  const isTypewriter = config.animation === "typewriter";
  const isBounce = config.animation === "bounce";

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center transition-opacity duration-500"
      style={{
        backgroundColor: config.bgColor,
        opacity: animPhase === "exit" ? 0 : 1,
        pointerEvents: animPhase === "exit" ? "none" : "auto",
      }}
      aria-hidden
    >
      {/* Particle / sparkle effect */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: 20 }, (_, i) => (
          <div
            key={i}
            className="absolute rounded-full"
            style={{
              width: `${Math.random() * 4 + 2}px`,
              height: `${Math.random() * 4 + 2}px`,
              backgroundColor: config.accentColor,
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              opacity: animPhase === "show" ? 0.6 : 0,
              transform: `scale(${animPhase === "show" ? 1 : 0})`,
              transition: `all ${0.5 + Math.random() * 1}s ease ${Math.random() * 0.5}s`,
              animation: animPhase === "show" ? `splash-float ${2 + Math.random() * 3}s ease-in-out infinite alternate` : "none",
            }}
          />
        ))}
      </div>

      {/* Logo */}
      <div
        className="relative flex items-center gap-3 transition-all duration-500"
        style={{
          transform: animPhase === "enter"
            ? isBounce ? "scale(0.3)" : "scale(0.8)"
            : animPhase === "show"
            ? "scale(1)"
            : "scale(1.05)",
          opacity: animPhase === "enter" ? 0 : 1,
        }}
      >
        {config.logoUrl ? (
          <img
            src={config.logoUrl}
            alt=""
            className="size-14 rounded-2xl object-contain"
          />
        ) : (
          <span
            className="flex size-14 items-center justify-center rounded-2xl text-2xl font-extrabold"
            style={{ backgroundColor: config.accentColor, color: config.bgColor }}
          >
            F
          </span>
        )}
        <span className="text-4xl font-bold tracking-tight text-white md:text-5xl">
          {brandName.slice(0, -2)}
          <span style={{ color: config.accentColor }}>
            {brandName.slice(-2)}
          </span>
        </span>
      </div>

      {/* Tagline */}
      <p
        className="mt-4 text-lg font-medium tracking-wide transition-opacity duration-500"
        style={{
          color: "rgba(255,255,255,0.8)",
          opacity: animPhase === "show" ? 1 : 0,
        }}
      >
        {isTypewriter ? config.tagline.slice(0, typedChars) : config.tagline}
        {isTypewriter && typedChars < config.tagline.length && (
          <span className="ml-0.5 inline-block w-0.5 animate-pulse bg-white/70" style={{ height: "1.1em" }} />
        )}
      </p>

      {/* Loading spinner */}
      <div
        className="mt-8 size-5 rounded-full border-2 border-white/20 transition-opacity duration-300"
        style={{
          borderTopColor: config.accentColor,
          animation: "spin 0.8s linear infinite",
          opacity: animPhase === "show" ? 1 : 0,
        }}
      />

      <style>{`
        @keyframes splash-float {
          from { transform: translateY(0) scale(1); }
          to { transform: translateY(-20px) scale(1.5); }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
