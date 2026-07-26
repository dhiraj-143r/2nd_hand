"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

interface MediaSlide {
  id: string;
  title: string;
  mediaUrl: string;
  mediaType: string;
  linkUrl: string | null;
  linkLabel: string | null;
}

const STORAGE_KEY = "farzii_promo_dismissed";
const AUTO_ADVANCE_MS = 5000;

export function PromoCarousel({ campusId }: { campusId?: string | null }) {
  const [slides, setSlides] = useState<MediaSlide[]>([]);
  const [current, setCurrent] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Check if dismissed this session
  useEffect(() => {
    if (sessionStorage.getItem(STORAGE_KEY) === "true") {
      setDismissed(true);
    }
  }, []);

  // Fetch active media
  useEffect(() => {
    if (dismissed) return;
    const url = campusId
      ? `/api/marketing/media?campusId=${campusId}`
      : "/api/marketing/media";
    fetch(url)
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data?.media?.length) {
          setSlides(json.data.media);
        }
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [campusId, dismissed]);

  // Auto-advance timer
  const resetTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (slides.length <= 1) return;
    timerRef.current = setTimeout(() => {
      goTo((prev) => (prev + 1) % slides.length);
    }, AUTO_ADVANCE_MS);
  }, [slides.length]);

  useEffect(() => {
    resetTimer();
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [current, resetTimer]);

  function goTo(next: number | ((prev: number) => number)) {
    setTransitioning(true);
    setCurrent((prev) => {
      const val = typeof next === "function" ? next(prev) : next;
      return val;
    });
    setTimeout(() => setTransitioning(false), 400);
    resetTimer();
  }

  function handleDismiss() {
    setDismissed(true);
    sessionStorage.setItem(STORAGE_KEY, "true");
  }

  // Touch handlers for mobile swipe
  function handleTouchStart(e: React.TouchEvent) {
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, t: Date.now() };
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (!touchStartRef.current) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    const dt = Date.now() - touchStartRef.current.t;
    touchStartRef.current = null;

    // Only swipe if horizontal movement > vertical and > 50px within 300ms
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 50 && dt < 300) {
      if (dx < 0 && current < slides.length - 1) {
        goTo(current + 1);
      } else if (dx > 0 && current > 0) {
        goTo(current - 1);
      }
    }
  }

  // Don't render anything if dismissed, loading, or no slides
  if (dismissed || !loaded || slides.length === 0) return null;

  const slide = slides[current];

  return (
    <section
      ref={containerRef}
      aria-label="Promotional carousel"
      className="promo-carousel relative w-full overflow-hidden border-b border-border/40"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Slide content */}
      <div className="relative aspect-[16/7] w-full sm:aspect-[16/5] md:aspect-[16/4]">
        {slides.map((s, i) => {
          const isActive = i === current;
          return (
            <div
              key={s.id}
              className={`absolute inset-0 transition-all duration-500 ease-in-out ${
                isActive
                  ? "opacity-100 scale-100"
                  : "opacity-0 scale-105 pointer-events-none"
              }`}
            >
              {s.mediaType === "video" ? (
                <video
                  src={s.mediaUrl}
                  autoPlay={isActive}
                  muted
                  loop
                  playsInline
                  className="h-full w-full object-cover"
                />
              ) : (
                <img
                  src={s.mediaUrl}
                  alt={s.title}
                  className="h-full w-full object-cover"
                  loading={i === 0 ? "eager" : "lazy"}
                  draggable={false}
                />
              )}

              {/* Gradient overlay for text readability */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

              {/* CTA overlay */}
              {(s.linkUrl || s.title) && (
                <div className="absolute bottom-0 left-0 right-0 p-4 pb-5 sm:p-6 md:p-8">
                  <p className="text-sm font-semibold text-white/90 drop-shadow-lg sm:text-base md:text-lg">
                    {s.title}
                  </p>
                  {s.linkUrl && (
                    <Link
                      href={s.linkUrl}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-4 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-all hover:bg-white/30 active:scale-95 sm:text-sm"
                    >
                      {s.linkLabel || "Learn more →"}
                    </Link>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Skip / Dismiss button — large touch target for mobile */}
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss promotional carousel"
        className="absolute right-2 top-2 z-20 flex size-9 items-center justify-center rounded-full bg-black/40 text-white/80 backdrop-blur-sm transition-all hover:bg-black/60 hover:text-white active:scale-90 sm:right-3 sm:top-3 sm:size-8"
      >
        <X className="size-4" />
      </button>

      {/* Navigation arrows — hidden on mobile (use swipe), shown on desktop */}
      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => goTo((current - 1 + slides.length) % slides.length)}
            aria-label="Previous slide"
            className="absolute left-2 top-1/2 z-10 hidden -translate-y-1/2 items-center justify-center rounded-full bg-black/30 p-2 text-white/80 backdrop-blur-sm transition-all hover:bg-black/50 hover:text-white sm:flex"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => goTo((current + 1) % slides.length)}
            aria-label="Next slide"
            className="absolute right-2 top-1/2 z-10 hidden -translate-y-1/2 items-center justify-center rounded-full bg-black/30 p-2 text-white/80 backdrop-blur-sm transition-all hover:bg-black/50 hover:text-white sm:flex"
          >
            <ChevronRight className="size-5" />
          </button>
        </>
      )}

      {/* Dot indicators */}
      {slides.length > 1 && (
        <div className="absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 gap-1.5 sm:bottom-3">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Go to slide ${i + 1}`}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === current
                  ? "w-6 bg-white"
                  : "w-1.5 bg-white/40 hover:bg-white/60"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
