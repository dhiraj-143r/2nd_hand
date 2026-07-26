"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { X, ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import Link from "next/link";

interface MediaSlide {
  id: string;
  title: string;
  mediaUrl: string;
  mediaType: string;
  linkUrl: string | null;
  linkLabel: string | null;
  allowFullscreen: boolean;
  maxViewsPerUser: number;
  displayDurationMs: number;
  targetAudience: string;
}

const DISMISS_KEY = "farzii_promo_dismissed";
const VIEWS_KEY = "farzii_promo_views"; // JSON: { [slideId]: count }

function getViewCounts(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(VIEWS_KEY) || "{}");
  } catch {
    return {};
  }
}

function incrementView(slideId: string) {
  const counts = getViewCounts();
  counts[slideId] = (counts[slideId] || 0) + 1;
  localStorage.setItem(VIEWS_KEY, JSON.stringify(counts));
}

export function PromoCarousel({
  campusId,
  isLoggedIn,
}: {
  campusId?: string | null;
  isLoggedIn?: boolean;
}) {
  const [slides, setSlides] = useState<MediaSlide[]>([]);
  const [current, setCurrent] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [fullscreenSlide, setFullscreenSlide] = useState<MediaSlide | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const fullscreenTouchRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const viewedRef = useRef<Set<string>>(new Set());

  // Check session dismiss
  useEffect(() => {
    if (sessionStorage.getItem(DISMISS_KEY) === "true") {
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
          const viewCounts = getViewCounts();
          // Filter by audience and view limits
          const filtered = (json.data.media as MediaSlide[]).filter((s) => {
            // Audience check
            if (s.targetAudience === "logged_in" && !isLoggedIn) return false;
            if (s.targetAudience === "logged_out" && isLoggedIn) return false;
            // View limit check
            if (s.maxViewsPerUser > 0 && (viewCounts[s.id] || 0) >= s.maxViewsPerUser) return false;
            return true;
          });
          setSlides(filtered);
        }
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [campusId, dismissed, isLoggedIn]);

  // Track view impressions
  useEffect(() => {
    if (slides.length === 0) return;
    const slide = slides[current];
    if (slide && !viewedRef.current.has(slide.id)) {
      viewedRef.current.add(slide.id);
      incrementView(slide.id);
    }
  }, [current, slides]);

  // Auto-open fullscreen on first load (splash screen behavior)
  const autoFullscreenRef = useRef(false);
  useEffect(() => {
    if (autoFullscreenRef.current || slides.length === 0) return;
    autoFullscreenRef.current = true;
    // Auto-show the first slide with fullscreen enabled
    const firstFs = slides.find((s) => s.allowFullscreen);
    if (firstFs) {
      setFullscreenSlide(firstFs);
    }
  }, [slides]);

  // Auto-advance with per-slide duration
  const resetTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (slides.length <= 1) return;
    const currentSlide = slides[current];
    const duration = currentSlide?.displayDurationMs || 5000;
    timerRef.current = setTimeout(() => {
      setCurrent((prev) => (prev + 1) % slides.length);
    }, duration);
  }, [slides, current]);

  useEffect(() => {
    if (fullscreenSlide) {
      if (timerRef.current) clearTimeout(timerRef.current);
      return;
    }
    resetTimer();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [current, resetTimer, fullscreenSlide]);

  // Body scroll lock for fullscreen
  useEffect(() => {
    if (fullscreenSlide) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [fullscreenSlide]);

  // Escape to close fullscreen
  useEffect(() => {
    if (!fullscreenSlide) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setFullscreenSlide(null);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [fullscreenSlide]);

  function goTo(next: number) {
    setCurrent(next);
    resetTimer();
  }

  function handleDismiss() {
    setDismissed(true);
    sessionStorage.setItem(DISMISS_KEY, "true");
  }

  function handleSlideTap(slide: MediaSlide) {
    if (slide.allowFullscreen) setFullscreenSlide(slide);
  }

  // Carousel touch
  function handleTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, t: Date.now() };
  }
  function handleTouchEnd(e: React.TouchEvent) {
    if (!touchStartRef.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    const dt = Date.now() - touchStartRef.current.t;
    touchStartRef.current = null;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 50 && dt < 400) {
      if (dx < 0 && current < slides.length - 1) goTo(current + 1);
      else if (dx > 0 && current > 0) goTo(current - 1);
    }
  }

  // Fullscreen swipe-down-to-close
  function handleFsTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    fullscreenTouchRef.current = { x: t.clientX, y: t.clientY, t: Date.now() };
  }
  function handleFsTouchEnd(e: React.TouchEvent) {
    if (!fullscreenTouchRef.current) return;
    const t = e.changedTouches[0];
    const dy = t.clientY - fullscreenTouchRef.current.y;
    const dx = t.clientX - fullscreenTouchRef.current.x;
    const dt = Date.now() - fullscreenTouchRef.current.t;
    fullscreenTouchRef.current = null;
    if (dy > 80 && Math.abs(dy) > Math.abs(dx) && dt < 500) setFullscreenSlide(null);
  }

  if (dismissed || !loaded || slides.length === 0) return null;

  return (
    <>
      {/* ── Carousel ── */}
      <section
        aria-label="Promotional carousel"
        className="relative w-full overflow-hidden border-b border-border/40"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="relative aspect-[16/7] w-full sm:aspect-[16/5] md:aspect-[16/4]">
          {slides.map((s, i) => {
            const isActive = i === current;
            return (
              <div
                key={s.id}
                className={`absolute inset-0 transition-all duration-500 ease-in-out ${
                  isActive ? "opacity-100 scale-100" : "opacity-0 scale-105 pointer-events-none"
                }`}
                onClick={() => handleSlideTap(s)}
                role={s.allowFullscreen ? "button" : undefined}
                tabIndex={s.allowFullscreen && isActive ? 0 : -1}
                aria-label={s.allowFullscreen ? `View ${s.title} fullscreen` : undefined}
                style={{ cursor: s.allowFullscreen ? "pointer" : "default" }}
              >
                {s.mediaType === "video" ? (
                  <video src={s.mediaUrl} autoPlay={isActive} muted loop playsInline className="h-full w-full object-cover" />
                ) : (
                  <img src={s.mediaUrl} alt={s.title} className="h-full w-full object-cover" loading={i === 0 ? "eager" : "lazy"} draggable={false} />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                <div className="absolute bottom-0 left-0 right-12 p-4 pb-5 sm:p-6 md:p-8">
                  <p className="text-sm font-semibold text-white/90 drop-shadow-lg sm:text-base md:text-lg">{s.title}</p>
                  <div className="mt-2 flex items-center gap-2">
                    {s.linkUrl && (
                      <Link href={s.linkUrl} onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-4 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-all hover:bg-white/30 active:scale-95 sm:text-sm">
                        {s.linkLabel || "Learn more →"}
                      </Link>
                    )}
                    {s.allowFullscreen && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] text-white/60 backdrop-blur-sm sm:text-xs">
                        <Maximize2 className="size-3" /> Tap to expand
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Skip button */}
        <button type="button" onClick={handleDismiss} aria-label="Dismiss promotional carousel" className="absolute right-2 top-2 z-20 flex size-9 items-center justify-center rounded-full bg-black/40 text-white/80 backdrop-blur-sm transition-all hover:bg-black/60 hover:text-white active:scale-90 sm:right-3 sm:top-3 sm:size-8">
          <X className="size-4" />
        </button>

        {/* Desktop nav arrows */}
        {slides.length > 1 && (
          <>
            <button type="button" onClick={() => goTo((current - 1 + slides.length) % slides.length)} aria-label="Previous slide" className="absolute left-2 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-black/30 p-2 text-white/80 backdrop-blur-sm hover:bg-black/50 hover:text-white sm:flex">
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" onClick={() => goTo((current + 1) % slides.length)} aria-label="Next slide" className="absolute right-2 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-black/30 p-2 text-white/80 backdrop-blur-sm hover:bg-black/50 hover:text-white sm:flex">
              <ChevronRight className="size-5" />
            </button>
          </>
        )}

        {/* Dots */}
        {slides.length > 1 && (
          <div className="absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 gap-1.5 sm:bottom-3">
            {slides.map((s, i) => (
              <button key={s.id} type="button" onClick={() => goTo(i)} aria-label={`Go to slide ${i + 1}`}
                className={`h-1.5 rounded-full transition-all duration-300 ${i === current ? "w-6 bg-white" : "w-1.5 bg-white/40 hover:bg-white/60"}`} />
            ))}
          </div>
        )}
      </section>

      {/* ── Fullscreen Viewer ── */}
      {fullscreenSlide && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/95 backdrop-blur-sm" onClick={() => setFullscreenSlide(null)} onTouchStart={handleFsTouchStart} onTouchEnd={handleFsTouchEnd}>
          <button type="button" onClick={() => setFullscreenSlide(null)} aria-label="Close fullscreen" className="absolute right-3 top-3 z-10 flex size-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md hover:bg-white/20 active:scale-90 sm:right-5 sm:top-5">
            <X className="size-5" />
          </button>
          <p className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full bg-white/10 px-4 py-1.5 text-xs text-white/50 backdrop-blur-sm sm:hidden">Swipe down to close</p>
          <div className="absolute left-3 top-3 right-16 z-10 sm:left-5 sm:top-5">
            <p className="text-sm font-semibold text-white/90 drop-shadow-lg sm:text-lg">{fullscreenSlide.title}</p>
            {fullscreenSlide.linkUrl && (
              <Link href={fullscreenSlide.linkUrl} onClick={(e) => e.stopPropagation()} className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-1.5 text-xs font-medium text-white backdrop-blur-sm hover:bg-white/25 active:scale-95 sm:text-sm">
                {fullscreenSlide.linkLabel || "Learn more →"}
              </Link>
            )}
          </div>
          <div className="h-full w-full" onClick={(e) => e.stopPropagation()}>
            {fullscreenSlide.mediaType === "video" ? (
              <video src={fullscreenSlide.mediaUrl} autoPlay loop playsInline controls className="h-full w-full object-contain" />
            ) : (
              <img src={fullscreenSlide.mediaUrl} alt={fullscreenSlide.title} className="h-full w-full object-contain" draggable={false} />
            )}
          </div>
        </div>
      )}
    </>
  );
}
