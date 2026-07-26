"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { X } from "lucide-react";

interface AnnouncementData {
  id: string;
  text: string;
  emoji: string | null;
  linkUrl: string | null;
  linkLabel: string | null;
  bgColor: string;
  textColor: string;
}

/**
 * True marquee ticker — each announcement scrolls fully across the screen
 * from right to left. Only after it exits does the next one enter.
 * Dismissible per session.
 */
export function AnnouncementBar() {
  const [announcements, setAnnouncements] = useState<AnnouncementData[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const [bgColor, setBgColor] = useState("#16a34a");
  const [textColor, setTextColor] = useState("#ffffff");

  // Refs for measuring text width and container width
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  // Animation state
  const [animKey, setAnimKey] = useState(0); // force re-mount to restart animation
  const [scrollDuration, setScrollDuration] = useState(10); // seconds

  useEffect(() => {
    if (sessionStorage.getItem("farzii-announcements-dismissed")) {
      setDismissed(true);
      return;
    }

    fetch("/api/marketing/public")
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data.announcements.length > 0) {
          setAnnouncements(json.data.announcements);
          const first = json.data.announcements[0];
          setBgColor(first.bgColor);
          setTextColor(first.textColor);
        }
      })
      .catch(() => {});
  }, []);

  // Calculate scroll duration based on text width (consistent reading speed)
  useEffect(() => {
    if (!textRef.current || !containerRef.current) return;

    // Wait a frame for the DOM to settle
    requestAnimationFrame(() => {
      const textWidth = textRef.current?.offsetWidth ?? 300;
      const containerWidth = containerRef.current?.offsetWidth ?? 1000;
      const totalDistance = containerWidth + textWidth;

      // Speed: ~120px per second — comfortable reading speed
      const duration = Math.max(6, totalDistance / 120);
      setScrollDuration(duration);
    });
  }, [currentIndex, announcements, animKey]);

  // When the scroll animation ends, advance to next announcement
  const handleAnimationEnd = useCallback(() => {
    if (announcements.length <= 1) {
      // Single announcement — just restart
      setAnimKey((k) => k + 1);
      return;
    }

    const nextIdx = (currentIndex + 1) % announcements.length;
    const next = announcements[nextIdx];

    // Smooth background color transition happens via CSS transition
    setBgColor(next.bgColor);
    setTextColor(next.textColor);

    // Small delay for bg color to start transitioning, then show next text
    setTimeout(() => {
      setCurrentIndex(nextIdx);
      setAnimKey((k) => k + 1);
    }, 150);
  }, [announcements, currentIndex]);

  function handleDismiss() {
    setDismissed(true);
    sessionStorage.setItem("farzii-announcements-dismissed", "1");
  }

  if (dismissed || announcements.length === 0) return null;

  const current = announcements[currentIndex];
  if (!current) return null;

  const Wrapper = current.linkUrl ? "a" : "div";
  const wrapperProps = current.linkUrl
    ? { href: current.linkUrl, target: "_self" as const }
    : {};

  return (
    <div
      ref={containerRef}
      className="relative z-30 overflow-hidden"
      style={{
        backgroundColor: bgColor,
        transition: "background-color 500ms ease-in-out",
      }}
    >
      <Wrapper
        {...wrapperProps}
        className="flex min-h-[32px] items-center py-1.5 text-xs font-medium md:min-h-[36px] md:text-sm"
        style={{ color: textColor }}
      >
        {/* Scrolling text — enters from right, exits to left */}
        <span
          ref={textRef}
          key={animKey}
          className="announcement-scroll inline-flex items-center gap-1.5 whitespace-nowrap"
          style={{
            animationDuration: `${scrollDuration}s`,
          }}
          onAnimationEnd={handleAnimationEnd}
        >
          {current.emoji && <span>{current.emoji}</span>}
          <span>{current.text}</span>
          {current.linkLabel && (
            <span className="ml-2 rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold backdrop-blur-sm">
              {current.linkLabel}
            </span>
          )}
        </span>
      </Wrapper>

      {/* Dismiss button */}
      <button
        type="button"
        onClick={handleDismiss}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 opacity-60 transition-opacity hover:opacity-100"
        style={{ color: textColor }}
        aria-label="Dismiss announcement"
      >
        <X className="size-3.5" />
      </button>

      {/* Multi-announcement dots */}
      {announcements.length > 1 && (
        <div className="absolute bottom-0.5 left-1/2 flex -translate-x-1/2 gap-1">
          {announcements.map((_, i) => (
            <span
              key={i}
              className="block size-1.5 rounded-full"
              style={{
                backgroundColor: textColor,
                opacity: i === currentIndex ? 1 : 0.3,
                transition: "opacity 400ms ease-in-out",
              }}
            />
          ))}
        </div>
      )}

      <style>{`
        @keyframes scroll-across {
          0% {
            transform: translateX(calc(100vw));
          }
          100% {
            transform: translateX(-100%);
          }
        }
        .announcement-scroll {
          position: relative;
          transform: translateX(100vw);
          animation-name: scroll-across;
          animation-timing-function: linear;
          animation-fill-mode: forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .announcement-scroll {
            animation: none;
            transform: none;
            margin: 0 auto;
          }
        }
      `}</style>
    </div>
  );
}
