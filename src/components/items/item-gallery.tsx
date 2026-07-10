"use client";

import { useCallback, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type GalleryImage = { id: string; url: string };

type ItemGalleryProps = {
  images: GalleryImage[];
  title: string;
  sold?: boolean;
  /** Optional listing video — shown as the FIRST slide, before the photos. */
  videoUrl?: string | null;
};

type Slide =
  | { kind: "video"; key: string; url: string }
  | { kind: "image"; key: string; url: string; imageIndex: number };

/**
 * Mobile-first swipeable gallery. If a video exists it's the first slide
 * (inline player), then the photos. Dots + thumbnail strip span all slides;
 * the full-screen viewer cycles the photos (the video has its own controls).
 */
export function ItemGallery({
  images,
  title,
  sold = false,
  videoUrl = null,
}: ItemGalleryProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);

  const slides: Slide[] = [
    ...(videoUrl ? [{ kind: "video" as const, key: "video", url: videoUrl }] : []),
    ...images.map((img, i) => ({
      kind: "image" as const,
      key: img.id,
      url: img.url,
      imageIndex: i,
    })),
  ];
  const slideCount = slides.length;
  const imageCount = images.length;

  const handleScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    setActive(
      Math.min(
        slideCount - 1,
        Math.max(0, Math.round(track.scrollLeft / track.clientWidth))
      )
    );
  }, [slideCount]);

  const scrollTo = useCallback((index: number) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({ left: index * track.clientWidth, behavior: "smooth" });
  }, []);

  const openViewer = (imageIndex: number) => {
    setViewerIndex(imageIndex);
    setViewerOpen(true);
  };

  const stepViewer = (delta: number) =>
    setViewerIndex((prev) => (prev + delta + imageCount) % imageCount);

  if (slideCount === 0) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center rounded-2xl border border-border bg-muted text-sm text-muted-foreground">
        No media
      </div>
    );
  }

  return (
    <figure className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl border border-border/70 bg-muted">
        <div
          ref={trackRef}
          onScroll={handleScroll}
          className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto"
          aria-roledescription="carousel"
          aria-label={`Media for ${title}`}
        >
          {slides.map((slide, index) =>
            slide.kind === "video" ? (
              <div
                key={slide.key}
                className="relative aspect-[4/3] w-full shrink-0 snap-center bg-black"
              >
                <video
                  src={slide.url}
                  controls
                  playsInline
                  preload="metadata"
                  className="h-full w-full object-contain"
                />
              </div>
            ) : (
              <button
                key={slide.key}
                type="button"
                onClick={() => openViewer(slide.imageIndex)}
                aria-label={`Open photo ${slide.imageIndex + 1} of ${imageCount} full screen`}
                className="relative aspect-[4/3] w-full shrink-0 cursor-zoom-in snap-center outline-none focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:ring-inset"
              >
                <Image
                  src={slide.url}
                  alt={`${title} — photo ${slide.imageIndex + 1} of ${imageCount}`}
                  fill
                  sizes="(max-width: 1024px) 100vw, 640px"
                  priority={index === 0}
                  className={cn("object-cover", sold && "opacity-70 saturate-50")}
                />
              </button>
            )
          )}
        </div>

        {sold && (
          <span className="pointer-events-none absolute top-3 left-3 rounded-md bg-foreground px-3 py-1 text-xs font-bold tracking-[0.2em] text-background uppercase shadow-lg">
            Sold
          </span>
        )}

        {/* Dot indicators */}
        {slideCount > 1 && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5"
            role="tablist"
            aria-label="Media navigation"
          >
            {slides.map((slide, index) => (
              <button
                key={slide.key}
                type="button"
                role="tab"
                aria-selected={index === active}
                aria-label={`Go to ${slide.kind} ${index + 1}`}
                onClick={() => scrollTo(index)}
                className={cn(
                  "pointer-events-auto size-2 rounded-full shadow-sm transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  index === active ? "w-5 bg-background" : "bg-background/60"
                )}
              />
            ))}
          </div>
        )}
      </div>

      {/* Thumbnail strip — desktop */}
      {slideCount > 1 && (
        <div className="hidden gap-2 md:flex" role="tablist" aria-label="Media thumbnails">
          {slides.map((slide, index) => (
            <button
              key={slide.key}
              type="button"
              role="tab"
              aria-selected={index === active}
              aria-label={
                slide.kind === "video" ? "Show video" : `Show photo ${index + 1}`
              }
              onClick={() => scrollTo(index)}
              className={cn(
                "relative aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-lg border-2 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/60",
                index === active
                  ? "border-primary"
                  : "border-transparent opacity-70 hover:opacity-100"
              )}
            >
              {slide.kind === "video" ? (
                <span className="flex h-full w-full items-center justify-center bg-black">
                  <Play aria-hidden className="size-5 fill-white text-white" />
                </span>
              ) : (
                <Image src={slide.url} alt="" fill sizes="80px" className="object-cover" />
              )}
            </button>
          ))}
        </div>
      )}

      {/* Full-screen photo viewer */}
      <Dialog open={viewerOpen} onOpenChange={setViewerOpen}>
        <DialogContent
          className="h-[92dvh] max-w-[calc(100%-1rem)] gap-0 border-none bg-black/95 p-2 text-white ring-0 sm:max-w-[min(72rem,calc(100%-2rem))]"
          showCloseButton
        >
          <DialogTitle className="sr-only">{title} — photo viewer</DialogTitle>
          <div className="relative h-full w-full">
            {imageCount > 0 && (
              <Image
                src={images[viewerIndex].url}
                alt={`${title} — photo ${viewerIndex + 1} of ${imageCount}`}
                fill
                sizes="100vw"
                className="object-contain"
              />
            )}
            {imageCount > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => stepViewer(-1)}
                  aria-label="Previous photo"
                  className="absolute top-1/2 left-2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition-colors outline-none hover:bg-white/20 focus-visible:ring-3 focus-visible:ring-white/60"
                >
                  <ChevronLeft aria-hidden className="size-6" />
                </button>
                <button
                  type="button"
                  onClick={() => stepViewer(1)}
                  aria-label="Next photo"
                  className="absolute top-1/2 right-2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition-colors outline-none hover:bg-white/20 focus-visible:ring-3 focus-visible:ring-white/60"
                >
                  <ChevronRight aria-hidden className="size-6" />
                </button>
                <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium tabular-nums backdrop-blur">
                  {viewerIndex + 1} / {imageCount}
                </span>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </figure>
  );
}
