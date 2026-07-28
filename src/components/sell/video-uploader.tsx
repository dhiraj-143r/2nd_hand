"use client";

/**
 * Optional listing video. Picks one video file, validates type + size on the
 * client, then uploads it:
 *   - Production: request a presigned PUT from /api/uploads/video-url and send
 *     the bytes DIRECTLY to S3 (never proxied through the app server).
 *   - Local dev: the presign route returns { fallback: true }, so we POST the
 *     file to /api/uploads/video instead.
 * On success the resulting public URL is lifted into the sell form state; a
 * <video> preview with a remove button is shown.
 */
import * as React from "react";
import { AlertCircle, Camera, Film, Loader2, X } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  VIDEO_ACCEPT,
  VIDEO_CONTENT_TYPES,
  VIDEO_MAX_BYTES,
  type VideoContentType,
} from "@/lib/validators/item";

type Status = "idle" | "uploading" | "done" | "error";

interface VideoUploaderProps {
  /** Current stored video URL (set once uploaded, or from edit-mode item). */
  value: string | null;
  onChange: (url: string | null) => void;
  /** Reports upload-in-progress so the wizard can block Next/Publish. */
  onBusyChange?: (busy: boolean) => void;
}

type ApiEnvelope<T> = {
  success: boolean;
  data?: T;
  error?: { message?: string };
};

/** XHR PUT so we get real upload progress (fetch can't stream request bytes). */
function putWithProgress(
  url: string,
  method: string,
  headers: Record<string, string>,
  body: Blob,
  onProgress: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error("Upload to storage failed"));
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(body);
  });
}

/** Dev-fallback multipart POST; resolves with the stored URL. */
function postFallback(
  file: File,
  onProgress: (pct: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/uploads/video");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText) as ApiEnvelope<{ url: string }>;
        if (xhr.status === 200 && json?.success && json.data) {
          resolve(json.data.url);
        } else {
          reject(new Error(json?.error?.message ?? "Upload failed"));
        }
      } catch {
        reject(new Error("Upload failed"));
      }
    };
    xhr.onerror = () => reject(new Error("Network error — check your connection"));
    const form = new FormData();
    form.append("file", file, file.name);
    xhr.send(form);
  });
}

export function VideoUploader({ value, onChange, onBusyChange }: VideoUploaderProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const cameraRef = React.useRef<HTMLInputElement>(null);
  const [status, setStatus] = React.useState<Status>("idle");
  const [progress, setProgress] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);

  const setBusy = React.useCallback(
    (busy: boolean) => onBusyChange?.(busy),
    [onBusyChange]
  );

  const upload = React.useCallback(
    async (file: File) => {
      setError(null);

      if (!VIDEO_CONTENT_TYPES.includes(file.type as VideoContentType)) {
        setError("Videos must be MP4, WebM or MOV.");
        return;
      }
      if (file.size > VIDEO_MAX_BYTES) {
        setError("Videos must be 50 MB or smaller.");
        return;
      }

      setStatus("uploading");
      setProgress(0);
      setBusy(true);
      try {
        // 1. Ask for a presigned target (or a dev-fallback signal).
        const res = await fetch("/api/uploads/video-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contentType: file.type, sizeBytes: file.size }),
        });
        const json = (await res.json()) as ApiEnvelope<{
          fallback?: boolean;
          uploadUrl?: string;
          publicUrl?: string;
          method?: string;
          headers?: Record<string, string>;
        }>;
        if (!res.ok || !json.success || !json.data) {
          throw new Error(json.error?.message ?? "Could not start the upload");
        }

        let url: string;
        if (json.data.fallback) {
          // 2a. Local dev: proxy the file through our server.
          url = await postFallback(file, setProgress);
        } else {
          // 2b. Prod: PUT the bytes straight to S3, then keep the public URL.
          await putWithProgress(
            json.data.uploadUrl!,
            json.data.method ?? "PUT",
            json.data.headers ?? {},
            file,
            setProgress
          );
          url = json.data.publicUrl!;
        }

        setStatus("done");
        setProgress(100);
        onChange(url);
      } catch (err) {
        setStatus("error");
        setError(err instanceof Error ? err.message : "Upload failed");
      } finally {
        setBusy(false);
      }
    },
    [onChange, setBusy]
  );

  const remove = () => {
    setStatus("idle");
    setProgress(0);
    setError(null);
    onChange(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const uploading = status === "uploading";

  return (
    <div className="space-y-2">
      {/* Gallery file picker */}
      <input
        ref={inputRef}
        type="file"
        accept={VIDEO_ACCEPT}
        className="sr-only"
        aria-label="Choose a video from gallery"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
          e.target.value = "";
        }}
      />
      {/* Camera video recording (mobile) */}
      <input
        ref={cameraRef}
        type="file"
        accept="video/*"
        capture="environment"
        className="sr-only"
        aria-label="Record a video"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
          e.target.value = "";
        }}
      />

      {value && status !== "uploading" ? (
        <div className="relative overflow-hidden rounded-xl border border-border bg-black">
          <video
            src={value}
            controls
            playsInline
            preload="metadata"
            className="aspect-video w-full bg-black"
          />
          <button
            type="button"
            aria-label="Remove video"
            onClick={remove}
            className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition-transform outline-none hover:scale-110 focus-visible:ring-3 focus-visible:ring-ring/60"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {uploading ? (
            <div className="flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/40 px-6 py-6 text-center">
              <Loader2 className="size-6 animate-spin text-primary" aria-hidden />
              <span className="text-sm font-medium text-foreground">
                Uploading… {progress}%
              </span>
              <span className="h-1 w-2/3 overflow-hidden rounded-full bg-border">
                <span
                  className="block h-full rounded-full bg-primary transition-[width]"
                  style={{ width: `${progress}%` }}
                />
              </span>
            </div>
          ) : (
            <div
              className={cn(
                "flex min-h-28 w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border bg-muted/40 px-6 py-6 text-center transition-colors",
                status === "error" && "border-destructive"
              )}
            >
              <span className="text-sm font-medium text-foreground">
                Add a video (optional)
              </span>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => cameraRef.current?.click()}
                  className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-background px-5 py-3 text-foreground shadow-sm transition-colors outline-none hover:border-primary/50 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <Camera className="size-5 text-primary" aria-hidden />
                  <span className="text-xs font-medium">Record</span>
                </button>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-background px-5 py-3 text-foreground shadow-sm transition-colors outline-none hover:border-primary/50 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <Film className="size-5 text-primary" aria-hidden />
                  <span className="text-xs font-medium">Gallery</span>
                </button>
              </div>
              <span className="text-xs text-muted-foreground">
                MP4, WebM or MOV · up to 50 MB
              </span>
            </div>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="flex items-center gap-1.5 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}
