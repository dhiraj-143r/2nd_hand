"use client";

import { useState, useCallback } from "react";
import {
  Save,
  Trash2,
  Plus,
  GripVertical,
  Image as ImageIcon,
  Film,
  Eye,
  EyeOff,
  ExternalLink,
  Upload,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface MediaEntry {
  id: string;
  title: string;
  mediaUrl: string;
  mediaType: string;
  linkUrl: string | null;
  linkLabel: string | null;
  position: number;
  active: boolean;
  campusId: string | null;
}

export function MediaConfigForm({
  initial,
}: {
  initial: MediaEntry[];
}) {
  const [entries, setEntries] = useState<MediaEntry[]>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // New entry form state
  const [newTitle, setNewTitle] = useState("");
  const [newMediaUrl, setNewMediaUrl] = useState("");
  const [newMediaType, setNewMediaType] = useState<"image" | "video">("image");
  const [newLinkUrl, setNewLinkUrl] = useState("");
  const [newLinkLabel, setNewLinkLabel] = useState("");
  const [previewFile, setPreviewFile] = useState<string | null>(null);

  function showSuccess(msg: string) {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3000);
  }

  // Upload file via existing upload endpoint
  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // Determine media type from file
    const isVideo = file.type.startsWith("video/");
    setNewMediaType(isVideo ? "video" : "image");

    // Preview
    const objectUrl = URL.createObjectURL(file);
    setPreviewFile(objectUrl);

    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("files", file);

      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        // If the upload endpoint doesn't support video, try video-url approach
        if (isVideo) {
          setError("Video upload not supported. Please paste a video URL instead.");
          setPreviewFile(null);
        } else {
          setError(json.error?.message ?? "Upload failed");
          setPreviewFile(null);
        }
        return;
      }

      setNewMediaUrl(json.data.files[0].url);
    } catch {
      setError("Upload failed. Try again.");
      setPreviewFile(null);
    } finally {
      setUploading(false);
    }
  }

  // Add new entry
  async function handleAdd() {
    if (!newTitle.trim()) {
      setError("Title is required");
      return;
    }
    if (!newMediaUrl.trim()) {
      setError("Media URL is required. Upload a file or paste a URL.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/admin/marketing/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          mediaUrl: newMediaUrl.trim(),
          mediaType: newMediaType,
          linkUrl: newLinkUrl.trim() || null,
          linkLabel: newLinkLabel.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Failed to add");
        return;
      }

      setEntries((prev) => [...prev, json.data.media]);
      setNewTitle("");
      setNewMediaUrl("");
      setNewLinkUrl("");
      setNewLinkLabel("");
      setPreviewFile(null);
      showSuccess("Media added!");
    } catch {
      setError("Network error. Try again.");
    } finally {
      setSaving(false);
    }
  }

  // Toggle active
  async function toggleActive(id: string, active: boolean) {
    try {
      const res = await fetch("/api/admin/marketing/media", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, active }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setEntries((prev) =>
          prev.map((e) => (e.id === id ? { ...e, active } : e))
        );
      }
    } catch {
      setError("Failed to update");
    }
  }

  // Delete entry
  async function handleDelete(id: string) {
    if (!confirm("Delete this media entry?")) return;

    try {
      const res = await fetch(`/api/admin/marketing/media/${id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setEntries((prev) => prev.filter((e) => e.id !== id));
        showSuccess("Deleted!");
      }
    } catch {
      setError("Failed to delete");
    }
  }

  // Move item up/down in list
  async function moveItem(index: number, direction: "up" | "down") {
    const newEntries = [...entries];
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= newEntries.length) return;

    [newEntries[index], newEntries[swapIndex]] = [
      newEntries[swapIndex],
      newEntries[index],
    ];
    setEntries(newEntries);

    // Save new order
    try {
      await fetch(`/api/admin/marketing/media/${newEntries[0].id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderedIds: newEntries.map((e) => e.id),
        }),
      });
    } catch {
      // Revert on error
      setEntries(entries);
    }
  }

  return (
    <div className="space-y-6">
      {/* Add New Media */}
      <div className="rounded-xl border border-border/70 p-4 space-y-4">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Plus aria-hidden className="size-4 text-primary" />
          Add New Media
        </h2>

        {/* Upload area */}
        <div className="space-y-2">
          <Label>Upload Image or Video</Label>
          <div className="relative flex items-center gap-3">
            <label
              htmlFor="media-upload"
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground transition-colors hover:bg-muted/50 active:scale-[0.98]"
            >
              <Upload aria-hidden className="size-4" />
              {uploading ? "Uploading…" : "Choose file"}
            </label>
            <input
              id="media-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
              onChange={handleFileUpload}
              className="sr-only"
              disabled={uploading}
            />
            <span className="text-xs text-muted-foreground">or</span>
            <Input
              placeholder="Paste media URL…"
              value={newMediaUrl}
              onChange={(e) => setNewMediaUrl(e.target.value)}
              className="flex-1"
            />
          </div>

          {/* Type selector */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setNewMediaType("image")}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                newMediaType === "image"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:bg-muted"
              }`}
            >
              <ImageIcon className="size-3" /> Image
            </button>
            <button
              type="button"
              onClick={() => setNewMediaType("video")}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                newMediaType === "video"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:bg-muted"
              }`}
            >
              <Film className="size-3" /> Video
            </button>
          </div>
        </div>

        {/* Preview */}
        {(previewFile || newMediaUrl) && (
          <div className="overflow-hidden rounded-lg border border-border">
            {newMediaType === "video" ? (
              <video
                src={previewFile || newMediaUrl}
                muted
                autoPlay
                loop
                playsInline
                className="aspect-video w-full object-cover"
              />
            ) : (
              <img
                src={previewFile || newMediaUrl}
                alt="Preview"
                className="aspect-video w-full object-cover"
              />
            )}
          </div>
        )}

        {/* Title */}
        <div className="space-y-1.5">
          <Label htmlFor="new-title">Title</Label>
          <Input
            id="new-title"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="e.g. Semester Sale — Up to 50% off"
            maxLength={120}
          />
        </div>

        {/* Link */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="new-link">
              Link URL <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="new-link"
              value={newLinkUrl}
              onChange={(e) => setNewLinkUrl(e.target.value)}
              placeholder="https://…"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-label">
              Button Text <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="new-label"
              value={newLinkLabel}
              onChange={(e) => setNewLinkLabel(e.target.value)}
              placeholder="Shop Now →"
              maxLength={60}
            />
          </div>
        </div>

        <Button onClick={handleAdd} disabled={saving || uploading}>
          <Plus aria-hidden data-icon="inline-start" />
          {saving ? "Adding…" : "Add to Carousel"}
        </Button>
      </div>

      {/* Existing entries list */}
      {entries.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold">
            Carousel Items ({entries.length})
          </h2>

          <div className="space-y-2">
            {entries.map((entry, index) => (
              <div
                key={entry.id}
                className={`flex items-center gap-3 rounded-xl border p-3 transition-colors ${
                  entry.active
                    ? "border-border/70 bg-card"
                    : "border-border/40 bg-muted/30 opacity-60"
                }`}
              >
                {/* Reorder buttons */}
                <div className="flex shrink-0 flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => moveItem(index, "up")}
                    disabled={index === 0}
                    className="rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
                    aria-label="Move up"
                  >
                    <GripVertical className="size-3.5 rotate-90" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(index, "down")}
                    disabled={index === entries.length - 1}
                    className="rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
                    aria-label="Move down"
                  >
                    <GripVertical className="size-3.5 -rotate-90" />
                  </button>
                </div>

                {/* Thumbnail */}
                <div className="size-14 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                  {entry.mediaType === "video" ? (
                    <div className="flex h-full items-center justify-center bg-muted">
                      <Film className="size-5 text-muted-foreground" />
                    </div>
                  ) : (
                    <img
                      src={entry.mediaUrl}
                      alt={entry.title}
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>

                {/* Info */}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{entry.title}</p>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      {entry.mediaType === "video" ? (
                        <Film className="size-3" />
                      ) : (
                        <ImageIcon className="size-3" />
                      )}
                      {entry.mediaType}
                    </span>
                    {entry.linkUrl && (
                      <span className="flex items-center gap-1">
                        <ExternalLink className="size-3" />
                        linked
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex shrink-0 items-center gap-2">
                  <Switch
                    checked={entry.active}
                    onCheckedChange={(v) => toggleActive(entry.id, v)}
                    aria-label={entry.active ? "Active" : "Inactive"}
                  />
                  <button
                    type="button"
                    onClick={() => handleDelete(entry.id)}
                    className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                    aria-label="Delete"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {entries.length === 0 && (
        <div className="rounded-xl border border-dashed border-border bg-card/50 px-4 py-8 text-center text-sm text-muted-foreground">
          No media yet. Upload your first promotional banner above!
        </div>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}
      {successMsg && (
        <p className="text-sm font-medium text-emerald-500">{successMsg}</p>
      )}
    </div>
  );
}
