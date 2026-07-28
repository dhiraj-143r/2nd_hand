"use client";

/**
 * Photo step: drag-drop / tap-to-select, client-side compression
 * (browser-image-compression), upload to /api/uploads with live progress,
 * thumbnail grid with remove + reorder (drag on pointer devices, arrow
 * buttons everywhere — first image is the cover).
 */
import * as React from "react";
import imageCompression from "browser-image-compression";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  ImagePlus,
  Loader2,
  RotateCcw,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { MAX_IMAGES } from "@/lib/validators/item";

export type SellPhoto = {
  id: string;
  /** Server URL — set once the upload finishes. */
  url: string | null;
  /** Object URL (new photos) or server URL (edit mode) for previews. */
  preview: string;
  status: "processing" | "uploading" | "done" | "error";
  progress: number;
  error?: string;
  /** Original file kept around so a failed upload can be retried. */
  file?: File;
};

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

let photoSeq = 0;
const nextPhotoId = () => `photo-${Date.now()}-${photoSeq++}`;

/** Wrap an already-published image URL as a completed SellPhoto (edit mode). */
export function photoFromUrl(url: string): SellPhoto {
  return { id: nextPhotoId(), url, preview: url, status: "done", progress: 100 };
}

function uploadToServer(file: File, onProgress: (pct: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/uploads");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText);
        if (xhr.status === 200 && json?.success) {
          resolve(json.data.files[0].url as string);
        } else {
          reject(new Error(json?.error?.message ?? "Upload failed"));
        }
      } catch {
        reject(new Error("Upload failed"));
      }
    };
    xhr.onerror = () => reject(new Error("Network error — check your connection"));
    const form = new FormData();
    form.append("files", file, file.name);
    xhr.send(form);
  });
}

async function compressImage(file: File): Promise<File> {
  try {
    return await imageCompression(file, {
      maxSizeMB: 0.8,
      maxWidthOrHeight: 1600,
      useWebWorker: true,
      initialQuality: 0.82,
    });
  } catch {
    return file; // fall back to the original; the server enforces 5 MB
  }
}

interface PhotoUploaderProps {
  photos: SellPhoto[];
  setPhotos: React.Dispatch<React.SetStateAction<SellPhoto[]>>;
  error?: string;
}

export function PhotoUploader({ photos, setPhotos, error }: PhotoUploaderProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const cameraRef = React.useRef<HTMLInputElement>(null);
  const dragFrom = React.useRef<number | null>(null);
  const [dragActive, setDragActive] = React.useState(false);
  const [rejected, setRejected] = React.useState<string | null>(null);

  const patch = React.useCallback(
    (id: string, changes: Partial<SellPhoto>) => {
      setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, ...changes } : p)));
    },
    [setPhotos]
  );

  const processFile = React.useCallback(
    async (id: string, file: File) => {
      try {
        const compressed = await compressImage(file);
        patch(id, { status: "uploading", progress: 0 });
        const url = await uploadToServer(compressed, (pct) => patch(id, { progress: pct }));
        patch(id, { status: "done", url, progress: 100 });
      } catch (err) {
        patch(id, {
          status: "error",
          error: err instanceof Error ? err.message : "Upload failed",
        });
      }
    },
    [patch]
  );

  const addFiles = React.useCallback(
    (incoming: File[]) => {
      setRejected(null);
      const unsupported = incoming.filter((f) => !ACCEPTED_TYPES.includes(f.type));
      let accepted = incoming.filter((f) => ACCEPTED_TYPES.includes(f.type));

      setPhotos((prev) => {
        const slots = MAX_IMAGES - prev.length;
        const overflow = accepted.length > slots;
        accepted = accepted.slice(0, Math.max(0, slots));

        if (unsupported.length > 0) {
          setRejected("Only JPEG, PNG and WebP photos are supported.");
        } else if (overflow) {
          setRejected(`You can add up to ${MAX_IMAGES} photos.`);
        }

        const entries: SellPhoto[] = accepted.map((file) => ({
          id: nextPhotoId(),
          url: null,
          preview: URL.createObjectURL(file),
          status: "processing",
          progress: 0,
          file,
        }));
        // Kick off compression + upload outside the state updater.
        queueMicrotask(() => entries.forEach((e) => processFile(e.id, e.file!)));
        return [...prev, ...entries];
      });
    },
    [processFile, setPhotos]
  );

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.preview.startsWith("blob:")) URL.revokeObjectURL(target.preview);
      return prev.filter((p) => p.id !== id);
    });
  };

  const movePhoto = (from: number, to: number) => {
    setPhotos((prev) => {
      if (to < 0 || to >= prev.length || from === to) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const retryPhoto = (photo: SellPhoto) => {
    if (!photo.file) return removePhoto(photo.id);
    patch(photo.id, { status: "processing", progress: 0, error: undefined });
    void processFile(photo.id, photo.file);
  };

  const canAddMore = photos.length < MAX_IMAGES;

  return (
    <div className="space-y-3">
      {/* Gallery file picker */}
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES.join(",")}
        multiple
        className="sr-only"
        aria-label="Choose photos from gallery"
        onChange={(e) => {
          if (e.target.files?.length) addFiles(Array.from(e.target.files));
          e.target.value = ""; // allow re-selecting the same file
        }}
      />
      {/* Camera capture (mobile) */}
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        aria-label="Take a photo"
        onChange={(e) => {
          if (e.target.files?.length) addFiles(Array.from(e.target.files));
          e.target.value = "";
        }}
      />

      {photos.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            addFiles(Array.from(e.dataTransfer.files));
          }}
          className={cn(
            "flex min-h-52 w-full flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-border bg-muted/40 px-6 py-10 text-center transition-colors",
            dragActive && "border-primary bg-primary/10"
          )}
        >
          <span className="text-sm font-medium text-foreground">
            Add photos <span className="hidden sm:inline">or drag them here</span>
          </span>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => cameraRef.current?.click()}
              className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-background px-5 py-3 text-foreground shadow-sm transition-colors outline-none hover:border-primary/50 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Camera className="size-6 text-primary" aria-hidden />
              <span className="text-xs font-medium">Camera</span>
            </button>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-background px-5 py-3 text-foreground shadow-sm transition-colors outline-none hover:border-primary/50 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <ImagePlus className="size-6 text-primary" aria-hidden />
              <span className="text-xs font-medium">Gallery</span>
            </button>
          </div>
          <span className="text-xs text-muted-foreground">
            JPEG, PNG or WebP · up to {MAX_IMAGES} photos · first photo becomes the cover
          </span>
        </div>
      ) : (
        <div
          onDragOver={(e) => e.preventDefault()}
          className="grid grid-cols-3 gap-2 sm:gap-3"
          role="list"
          aria-label="Listing photos"
        >
          {photos.map((photo, index) => (
            <div
              key={photo.id}
              role="listitem"
              draggable={photo.status === "done"}
              onDragStart={() => (dragFrom.current = index)}
              onDragEnter={() => {
                if (dragFrom.current !== null && dragFrom.current !== index) {
                  movePhoto(dragFrom.current, index);
                  dragFrom.current = index;
                }
              }}
              onDragEnd={() => (dragFrom.current = null)}
              className={cn(
                "group relative aspect-square overflow-hidden rounded-xl border border-border bg-muted",
                photo.status === "error" && "border-destructive"
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- blob: previews can't go through next/image */}
              <img
                src={photo.preview}
                alt={`Photo ${index + 1}${index === 0 ? " (cover)" : ""}`}
                className={cn(
                  "size-full object-cover",
                  photo.status !== "done" && "opacity-60"
                )}
              />

              {index === 0 && photo.status === "done" && (
                <span className="absolute top-1 left-1 rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground shadow-sm">
                  Cover
                </span>
              )}

              {(photo.status === "processing" || photo.status === "uploading") && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-background/50">
                  <Loader2 className="size-5 animate-spin text-primary" aria-hidden />
                  <span className="text-[10px] font-medium text-foreground">
                    {photo.status === "processing"
                      ? "Optimizing…"
                      : `Uploading ${photo.progress}%`}
                  </span>
                  {photo.status === "uploading" && (
                    <span className="h-1 w-3/5 overflow-hidden rounded-full bg-border">
                      <span
                        className="block h-full rounded-full bg-primary transition-[width]"
                        style={{ width: `${photo.progress}%` }}
                      />
                    </span>
                  )}
                </div>
              )}

              {photo.status === "error" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-background/70 p-1 text-center">
                  <AlertCircle className="size-4 text-destructive" aria-hidden />
                  <span className="line-clamp-2 text-[10px] text-destructive">
                    {photo.error}
                  </span>
                  <button
                    type="button"
                    onClick={() => retryPhoto(photo)}
                    className="mt-0.5 inline-flex items-center gap-1 rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground"
                  >
                    <RotateCcw className="size-3" aria-hidden /> Retry
                  </button>
                </div>
              )}

              <button
                type="button"
                aria-label={`Remove photo ${index + 1}`}
                onClick={() => removePhoto(photo.id)}
                className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition-transform outline-none hover:scale-110 focus-visible:ring-3 focus-visible:ring-ring/60"
              >
                <X className="size-3.5" aria-hidden />
              </button>

              {photo.status === "done" && photos.length > 1 && (
                <div className="absolute right-1 bottom-1 left-1 flex justify-between opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                  <button
                    type="button"
                    aria-label={`Move photo ${index + 1} earlier`}
                    disabled={index === 0}
                    onClick={() => movePhoto(index, index - 1)}
                    className="flex size-6 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/60 disabled:opacity-0"
                  >
                    <ArrowLeft className="size-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move photo ${index + 1} later`}
                    disabled={index === photos.length - 1}
                    onClick={() => movePhoto(index, index + 1)}
                    className="flex size-6 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/60 disabled:opacity-0"
                  >
                    <ArrowRight className="size-3.5" aria-hidden />
                  </button>
                </div>
              )}
            </div>
          ))}

          {canAddMore && (
            <>
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                aria-label="Take a photo"
                className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border text-muted-foreground transition-colors outline-none hover:border-primary/50 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Camera className="size-5" aria-hidden />
                <span className="text-[10px] font-medium">Camera</span>
              </button>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  addFiles(Array.from(e.dataTransfer.files));
                }}
                aria-label="Add more photos from gallery"
                className={cn(
                  "flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border text-muted-foreground transition-colors outline-none hover:border-primary/50 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50",
                  dragActive && "border-primary text-primary"
                )}
              >
                <ImagePlus className="size-5" aria-hidden />
                <span className="text-[10px] font-medium">Gallery</span>
              </button>
            </>
          )}
        </div>
      )}

      {photos.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {photos.length}/{MAX_IMAGES} photos · drag or use arrows to reorder · the
          first photo is your cover
        </p>
      )}

      {(rejected || error) && (
        <p role="alert" className="text-sm text-destructive">
          {rejected ?? error}
        </p>
      )}
    </div>
  );
}
