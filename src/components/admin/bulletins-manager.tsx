"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Megaphone,
  Pin,
  PinOff,
  Plus,
  Trash2,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Bulletin {
  id: string;
  title: string;
  body: string;
  images: string[];
  linkUrl: string | null;
  linkLabel: string | null;
  campusId: string | null;
  active: boolean;
  pinned: boolean;
  publishedAt: string;
  expiresAt: string | null;
  createdById: string;
  createdAt: string;
}

export function BulletinsManager({
  campuses,
}: {
  campuses: { id: string; name: string }[];
}) {
  const [bulletins, setBulletins] = useState<Bulletin[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [campusId, setCampusId] = useState<string>("ALL");
  const [pinned, setPinned] = useState(false);
  const [expiresAt, setExpiresAt] = useState("");
  const [sendNotification, setSendNotification] = useState(true);

  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Bulletin | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);

  const loadBulletins = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/marketing/bulletins");
      const json = await res.json();
      if (res.ok && json?.success) {
        setBulletins(json.data.bulletins);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBulletins();
  }, [loadBulletins]);

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remaining = 3 - images.length;
    if (remaining <= 0) {
      setError("Maximum 3 images per bulletin");
      return;
    }

    const toUpload = Array.from(files).slice(0, remaining);
    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      toUpload.forEach((f) => formData.append("files", f));

      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();

      if (!res.ok || !json?.success) {
        setError(json?.error?.message ?? "Upload failed");
        return;
      }

      const urls = (json.data.files as { url: string }[]).map((f) => f.url);
      setImages((prev) => [...prev, ...urls].slice(0, 3));
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function removeImage(index: number) {
    setImages((prev) => prev.filter((_, i) => i !== index));
  }

  async function handlePublish() {
    if (!title.trim() || !body.trim()) {
      setError("Title and body are required");
      return;
    }

    setBusy(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/admin/marketing/bulletins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim(),
          images,
          linkUrl: linkUrl.trim() || null,
          linkLabel: linkLabel.trim() || null,
          campusId: campusId === "ALL" ? null : campusId,
          pinned,
          expiresAt: expiresAt || null,
          sendNotification,
        }),
      });
      const json = await res.json();

      if (!res.ok || !json?.success) {
        setError(json?.error?.message ?? "Could not publish bulletin.");
        return;
      }

      const notif = json.data.notifications;
      setSuccess(
        `Published! ${sendNotification ? `Notified ${notif.inapp} in-app, ${notif.push} push.` : "No notifications sent."}`
      );

      // Reset form
      setTitle("");
      setBody("");
      setImages([]);
      setLinkUrl("");
      setLinkLabel("");
      setCampusId("ALL");
      setPinned(false);
      setExpiresAt("");
      setSendNotification(true);
      loadBulletins();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(bulletin: Bulletin) {
    try {
      const res = await fetch("/api/admin/marketing/bulletins", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: bulletin.id, active: !bulletin.active }),
      });
      if (res.ok) loadBulletins();
    } catch {
      // silent
    }
  }

  async function togglePin(bulletin: Bulletin) {
    try {
      const res = await fetch("/api/admin/marketing/bulletins", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: bulletin.id, pinned: !bulletin.pinned }),
      });
      if (res.ok) loadBulletins();
    } catch {
      // silent
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/marketing/bulletins/${deleteTarget.id}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setDeleteTarget(null);
        loadBulletins();
      }
    } catch {
      // silent
    } finally {
      setBusy(false);
    }
  }

  function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  const canPublish = title.trim().length > 0 && body.trim().length > 0;

  return (
    <div className="space-y-8">
      {/* ── Create New Bulletin ── */}
      <div className="space-y-4 rounded-xl border border-border/70 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Plus aria-hidden className="size-4 text-primary" />
          New Bulletin
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="bulletin-title">Title</Label>
          <Input
            id="bulletin-title"
            value={title}
            onChange={(e) => {
              setError(null);
              setSuccess(null);
              setTitle(e.target.value);
            }}
            maxLength={200}
            placeholder="e.g. 🎉 New feature launched!"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="bulletin-body">Note / Message</Label>
          <Textarea
            id="bulletin-body"
            value={body}
            onChange={(e) => {
              setError(null);
              setSuccess(null);
              setBody(e.target.value);
            }}
            maxLength={5000}
            rows={5}
            placeholder="Write your announcement…"
          />
          <p className="text-right text-xs text-muted-foreground">
            {body.length}/5000
          </p>
        </div>

        {/* Images */}
        <div className="space-y-1.5">
          <Label>Images (up to 3)</Label>
          <div className="flex flex-wrap gap-2">
            {images.map((url, i) => (
              <div key={i} className="group relative">
                <img
                  src={url}
                  alt={`Upload ${i + 1}`}
                  className="size-20 rounded-lg border border-border object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeImage(i)}
                  className="absolute -top-1.5 -right-1.5 grid size-5 place-content-center rounded-full bg-destructive text-destructive-foreground opacity-0 transition-opacity group-hover:opacity-100"
                >
                  <X className="size-3" />
                </button>
              </div>
            ))}
            {images.length < 3 && (
              <label className="flex size-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border/70 text-muted-foreground transition-colors hover:border-primary hover:text-primary">
                {uploading ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : (
                  <>
                    <ImageIcon className="size-5" />
                    <span className="text-[10px]">Add</span>
                  </>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="hidden"
                  onChange={handleImageUpload}
                  disabled={uploading}
                />
              </label>
            )}
          </div>
        </div>

        {/* Link */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="bulletin-link">Link URL (optional)</Label>
            <Input
              id="bulletin-link"
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bulletin-link-label">Link Label (optional)</Label>
            <Input
              id="bulletin-link-label"
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              maxLength={60}
              placeholder="e.g. Check it out →"
            />
          </div>
        </div>

        {/* Targeting + options */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="bulletin-campus">Campus</Label>
            <Select value={campusId} onValueChange={(v) => setCampusId(v ?? "ALL")}>
              <SelectTrigger id="bulletin-campus" className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All campuses</SelectItem>
                {campuses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bulletin-expires">Expires (optional)</Label>
            <Input
              id="bulletin-expires"
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <Label className="flex cursor-pointer items-center gap-2 text-sm font-normal">
            <Switch checked={pinned} onCheckedChange={setPinned} />
            📌 Pin to top
          </Label>
          <Label className="flex cursor-pointer items-center gap-2 text-sm font-normal">
            <Switch
              checked={sendNotification}
              onCheckedChange={setSendNotification}
            />
            🔔 Send push notification
          </Label>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        {success && (
          <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm text-primary">
            {success}
          </div>
        )}

        <Button
          type="button"
          disabled={!canPublish || busy}
          onClick={handlePublish}
        >
          <Megaphone aria-hidden data-icon="inline-start" />
          {busy ? "Publishing…" : "Publish bulletin"}
        </Button>
      </div>

      {/* ── Existing Bulletins ── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">All Bulletins</h2>
          <Badge variant="secondary">{bulletins.length} total</Badge>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : bulletins.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border px-6 py-16 text-center">
            <div className="flex size-14 items-center justify-center rounded-full border border-primary/20 bg-accent">
              <Megaphone aria-hidden className="size-7 text-primary" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold">No bulletins yet</h2>
              <p className="text-sm text-muted-foreground">
                Create your first bulletin above to engage users.
              </p>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70">
            {bulletins.map((b) => {
              const isExpired =
                b.expiresAt && new Date(b.expiresAt) < new Date();
              return (
                <div
                  key={b.id}
                  className={`px-4 py-3.5 transition-colors hover:bg-muted/30 ${
                    !b.active || isExpired ? "opacity-60" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold leading-tight">
                          {b.title}
                        </p>
                        {b.pinned && (
                          <Badge
                            variant="secondary"
                            className="text-[10px]"
                          >
                            📌 Pinned
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {b.body}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          !b.active
                            ? "bg-red-500/10 text-red-500"
                            : isExpired
                              ? "bg-yellow-500/10 text-yellow-500"
                              : "bg-green-500/10 text-green-500"
                        }`}
                      >
                        {!b.active
                          ? "Inactive"
                          : isExpired
                            ? "Expired"
                            : "Active"}
                      </span>
                    </div>
                  </div>

                  {/* Image previews */}
                  {b.images.length > 0 && (
                    <div className="mt-2 flex gap-1.5">
                      {b.images.map((url, i) => (
                        <img
                          key={i}
                          src={url}
                          alt=""
                          className="size-12 rounded-md border border-border/50 object-cover"
                        />
                      ))}
                    </div>
                  )}

                  {/* Link */}
                  {b.linkUrl && (
                    <div className="mt-1.5 flex items-center gap-1 text-[10px] text-primary">
                      <ExternalLink className="size-3" />
                      <span className="truncate">{b.linkLabel || b.linkUrl}</span>
                    </div>
                  )}

                  {/* Actions row */}
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => toggleActive(b)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        title={b.active ? "Deactivate" : "Activate"}
                      >
                        {b.active ? (
                          <BellOff className="size-3" />
                        ) : (
                          <Bell className="size-3" />
                        )}
                        {b.active ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePin(b)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        title={b.pinned ? "Unpin" : "Pin"}
                      >
                        {b.pinned ? (
                          <PinOff className="size-3" />
                        ) : (
                          <Pin className="size-3" />
                        )}
                        {b.pinned ? "Unpin" : "Pin"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(b)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] text-destructive transition-colors hover:bg-destructive/10"
                      >
                        <Trash2 className="size-3" />
                        Delete
                      </button>
                    </div>
                    <span className="text-[10px] text-muted-foreground/70">
                      {formatDate(b.publishedAt)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete confirmation dialog */}
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this bulletin?</DialogTitle>
            <DialogDescription>
              &quot;{deleteTarget?.title}&quot; will be permanently removed. This
              can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={busy}
            >
              <Trash2 aria-hidden data-icon="inline-start" />
              {busy ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
