"use client";

import { useState } from "react";
import {
  Trash2,
  Plus,
  GripVertical,
  Image as ImageIcon,
  Film,
  ExternalLink,
  Upload,
  Eye,
  EyeOff,
  Clock,
  Users,
  Maximize2,
  ChevronDown,
  ChevronUp,
  Save,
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
  allowFullscreen: boolean;
  campusId: string | null;
  startsAt: string;
  expiresAt: string | null;
  maxViewsPerUser: number;
  displayDurationMs: number;
  targetAudience: string;
}

// ── Timezone helpers (IST = UTC+5:30) ──
// Convert UTC ISO string → "YYYY-MM-DDTHH:mm" in IST for datetime-local input
function utcToISTLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  // IST offset: +5:30 = +330 min
  const istMs = d.getTime() + 330 * 60 * 1000;
  const ist = new Date(istMs);
  const yyyy = ist.getUTCFullYear();
  const mm = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(ist.getUTCDate()).padStart(2, "0");
  const hh = String(ist.getUTCHours()).padStart(2, "0");
  const min = String(ist.getUTCMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

// Convert "YYYY-MM-DDTHH:mm" in IST → UTC ISO string for API
function istLocalToUTC(localVal: string): string {
  if (!localVal) return "";
  // Parse as IST: subtract 5:30 from the local value to get UTC
  const [datePart, timePart] = localVal.split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  const [h, min] = timePart.split(":").map(Number);
  // Build a UTC date by treating input as IST (UTC+5:30)
  const utcDate = new Date(Date.UTC(y, m - 1, d, h - 5, min - 30));
  return utcDate.toISOString();
}

function formatDateIST(d: string | null) {
  if (!d) return "Never";
  const date = new Date(d);
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

function isExpired(entry: MediaEntry) {
  if (!entry.expiresAt) return false;
  return new Date(entry.expiresAt) < new Date();
}

function isScheduled(entry: MediaEntry) {
  return new Date(entry.startsAt) > new Date();
}

function StatusBadge({ entry }: { entry: MediaEntry }) {
  if (!entry.active) {
    return <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">Disabled</span>;
  }
  if (isExpired(entry)) {
    return <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-medium text-red-400">Expired</span>;
  }
  if (isScheduled(entry)) {
    return <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-400">Scheduled</span>;
  }
  return <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400">Live</span>;
}

// ── Expanded Settings Sub-component (controlled inputs, save button) ──
function ExpandedSettings({
  entry,
  onSave,
  onToggle,
}: {
  entry: MediaEntry;
  onSave: (id: string, updates: Record<string, unknown>) => Promise<void>;
  onToggle: (id: string, field: string, value: boolean | string) => void;
}) {
  const [startsAt, setStartsAt] = useState(utcToISTLocal(entry.startsAt));
  const [expiresAt, setExpiresAt] = useState(utcToISTLocal(entry.expiresAt));
  const [maxViews, setMaxViews] = useState(entry.maxViewsPerUser);
  const [duration, setDuration] = useState(entry.displayDurationMs);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSave() {
    setSaving(true);
    const updates: Record<string, unknown> = {
      maxViewsPerUser: maxViews,
      displayDurationMs: duration,
    };
    if (startsAt) updates.startsAt = istLocalToUTC(startsAt);
    if (expiresAt) {
      updates.expiresAt = istLocalToUTC(expiresAt);
    } else {
      updates.expiresAt = null;
    }
    await onSave(entry.id, updates);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="border-t border-border/50 bg-muted/10 p-4 space-y-3">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Campaign Settings <span className="normal-case font-normal">(IST — Indian Standard Time)</span></p>

      {/* Schedule */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-xs flex items-center gap-1"><Clock className="size-3" /> Starts At (IST)</Label>
          <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          <p className="text-[10px] text-muted-foreground">Leave empty = starts immediately</p>
        </div>
        <div className="space-y-1">
          <Label className="text-xs flex items-center gap-1"><Clock className="size-3" /> Expires At (IST)</Label>
          <Input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          <p className="text-[10px] text-muted-foreground">Clear and save to make it never expire</p>
        </div>
      </div>

      {/* View limit + duration */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-xs flex items-center gap-1"><Eye className="size-3" /> Max Views Per User</Label>
          <Input type="number" min={0} max={100} value={maxViews} onChange={(e) => setMaxViews(Number(e.target.value))} />
          <p className="text-[10px] text-muted-foreground">0 = unlimited</p>
        </div>
        <div className="space-y-1">
          <Label className="text-xs flex items-center gap-1"><Clock className="size-3" /> Slide Duration (ms)</Label>
          <Input type="number" min={1000} max={30000} step={500} value={duration} onChange={(e) => setDuration(Number(e.target.value))} />
          <p className="text-[10px] text-muted-foreground">{(duration / 1000).toFixed(1)} seconds</p>
        </div>
      </div>

      {/* Audience + fullscreen */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-xs flex items-center gap-1"><Users className="size-3" /> Target Audience</Label>
          <div className="flex flex-wrap gap-1.5">
            {[{ v: "all", l: "Everyone" }, { v: "logged_in", l: "Logged in" }, { v: "logged_out", l: "Visitors" }].map((a) => (
              <button key={a.v} type="button" onClick={() => onToggle(entry.id, "targetAudience", a.v)}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${entry.targetAudience === a.v ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-muted"}`}>
                {a.l}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs flex items-center gap-1"><Maximize2 className="size-3" /> Fullscreen</Label>
          <div className="flex items-center gap-2">
            <Switch checked={entry.allowFullscreen} onCheckedChange={(v) => onToggle(entry.id, "allowFullscreen", v)} />
            <span className="text-xs text-muted-foreground">{entry.allowFullscreen ? "Enabled" : "Disabled"}</span>
          </div>
        </div>
      </div>

      {/* Save button */}
      <Button size="sm" onClick={handleSave} disabled={saving} variant={saved ? "outline" : "default"}>
        <Save aria-hidden className="size-3.5" />
        {saving ? "Saving…" : saved ? "✓ Saved" : "Save Changes"}
      </Button>
    </div>
  );
}

export function MediaConfigForm({ initial }: { initial: MediaEntry[] }) {
  const [entries, setEntries] = useState<MediaEntry[]>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // New entry form state
  const [newTitle, setNewTitle] = useState("");
  const [newMediaUrl, setNewMediaUrl] = useState("");
  const [newMediaType, setNewMediaType] = useState<"image" | "video">("image");
  const [newLinkUrl, setNewLinkUrl] = useState("");
  const [newLinkLabel, setNewLinkLabel] = useState("");
  const [newStartsAt, setNewStartsAt] = useState("");
  const [newExpiresAt, setNewExpiresAt] = useState("");
  const [newMaxViews, setNewMaxViews] = useState(0);
  const [newDuration, setNewDuration] = useState(5000);
  const [newAudience, setNewAudience] = useState("all");
  const [newFullscreen, setNewFullscreen] = useState(true);
  const [previewFile, setPreviewFile] = useState<string | null>(null);

  function showSuccess(msg: string) {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3000);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith("video/");
    setNewMediaType(isVideo ? "video" : "image");
    setPreviewFile(URL.createObjectURL(file));
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("files", file);
      const res = await fetch("/api/uploads", { method: "POST", body: formData });
      const json = await res.json();
      if (!res.ok || !json.success) {
        if (isVideo) {
          setError("Video upload not supported via file. Paste a direct video URL instead.");
        } else {
          setError(json.error?.message ?? "Upload failed");
        }
        setPreviewFile(null);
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

  async function handleAdd() {
    if (!newTitle.trim()) { setError("Title is required"); return; }
    if (!newMediaUrl.trim()) { setError("Media URL is required"); return; }
    setSaving(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        title: newTitle.trim(),
        mediaUrl: newMediaUrl.trim(),
        mediaType: newMediaType,
        linkUrl: newLinkUrl.trim() || null,
        linkLabel: newLinkLabel.trim() || null,
        allowFullscreen: newFullscreen,
        maxViewsPerUser: newMaxViews,
        displayDurationMs: newDuration,
        targetAudience: newAudience,
      };
      if (newStartsAt) body.startsAt = istLocalToUTC(newStartsAt);
      if (newExpiresAt) body.expiresAt = istLocalToUTC(newExpiresAt);

      const res = await fetch("/api/admin/marketing/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.success) { setError(json.error?.message ?? "Failed to add"); return; }

      setEntries((prev) => [...prev, json.data.media]);
      setNewTitle(""); setNewMediaUrl(""); setNewLinkUrl(""); setNewLinkLabel("");
      setNewStartsAt(""); setNewExpiresAt(""); setNewMaxViews(0); setNewDuration(5000);
      setNewAudience("all"); setNewFullscreen(true); setPreviewFile(null);
      showSuccess("Media added!");
    } catch { setError("Network error. Try again."); }
    finally { setSaving(false); }
  }

  async function toggleField(id: string, field: string, value: boolean | number | string) {
    try {
      const res = await fetch("/api/admin/marketing/media", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, [field]: value }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, [field]: value } : e)));
      }
    } catch { setError("Failed to update"); }
  }

  async function updateEntry(id: string, updates: Record<string, unknown>) {
    try {
      const res = await fetch("/api/admin/marketing/media", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...updates }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, ...json.data.media } : e)));
        showSuccess("Updated!");
      } else {
        setError(json.error?.message ?? "Failed to update");
      }
    } catch { setError("Failed to update"); }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this media entry?")) return;
    try {
      const res = await fetch(`/api/admin/marketing/media/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (res.ok && json.success) {
        setEntries((prev) => prev.filter((e) => e.id !== id));
        showSuccess("Deleted!");
      }
    } catch { setError("Failed to delete"); }
  }

  async function moveItem(index: number, direction: "up" | "down") {
    const newEntries = [...entries];
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= newEntries.length) return;
    [newEntries[index], newEntries[swapIndex]] = [newEntries[swapIndex], newEntries[index]];
    setEntries(newEntries);
    try {
      await fetch(`/api/admin/marketing/media/${newEntries[0].id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: newEntries.map((e) => e.id) }),
      });
    } catch { setEntries(entries); }
  }

  return (
    <div className="space-y-6">
      {/* ═══ Add New Media ═══ */}
      <div className="rounded-xl border border-border/70 p-4 space-y-4">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Plus aria-hidden className="size-4 text-primary" />
          Add New Media
        </h2>

        {/* Upload */}
        <div className="space-y-2">
          <Label>Upload Image or Video</Label>
          <div className="flex items-center gap-3 flex-wrap">
            <label htmlFor="media-upload" className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground transition-colors hover:bg-muted/50 active:scale-[0.98]">
              <Upload aria-hidden className="size-4" />
              {uploading ? "Uploading…" : "Choose file"}
            </label>
            <input id="media-upload" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" onChange={handleFileUpload} className="sr-only" disabled={uploading} />
            <span className="text-xs text-muted-foreground">or</span>
            <Input placeholder="Paste media URL…" value={newMediaUrl} onChange={(e) => setNewMediaUrl(e.target.value)} className="min-w-0 flex-1" />
          </div>
          <div className="flex gap-2">
            {(["image", "video"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setNewMediaType(t)}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${newMediaType === t ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-muted"}`}>
                {t === "image" ? <ImageIcon className="size-3" /> : <Film className="size-3" />} {t}
              </button>
            ))}
          </div>
        </div>

        {/* Preview */}
        {(previewFile || newMediaUrl) && (
          <div className="overflow-hidden rounded-lg border border-border">
            {newMediaType === "video" ? (
              <video src={previewFile || newMediaUrl} muted autoPlay loop playsInline className="aspect-video w-full object-cover" />
            ) : (
              <img src={previewFile || newMediaUrl} alt="Preview" className="aspect-video w-full object-cover" />
            )}
          </div>
        )}

        {/* Title */}
        <div className="space-y-1.5">
          <Label htmlFor="new-title">Title</Label>
          <Input id="new-title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. Semester Sale — Up to 50% off" maxLength={120} />
        </div>

        {/* Link */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="new-link">Link URL <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Input id="new-link" value={newLinkUrl} onChange={(e) => setNewLinkUrl(e.target.value)} placeholder="/browse?category=books" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-label">Button Text <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Input id="new-label" value={newLinkLabel} onChange={(e) => setNewLinkLabel(e.target.value)} placeholder="Shop Now →" maxLength={60} />
          </div>
        </div>

        {/* ── Campaign Controls ── */}
        <div className="rounded-lg border border-border/50 bg-muted/20 p-3 space-y-3">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Campaign Settings <span className="normal-case font-normal">(IST — Indian Standard Time)</span></p>

          {/* Schedule */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="new-starts" className="flex items-center gap-1.5"><Clock className="size-3" /> Starts At (IST)</Label>
              <Input id="new-starts" type="datetime-local" value={newStartsAt} onChange={(e) => setNewStartsAt(e.target.value)} />
              <p className="text-[10px] text-muted-foreground">Leave empty = starts immediately</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-expires" className="flex items-center gap-1.5"><Clock className="size-3" /> Expires At (IST)</Label>
              <Input id="new-expires" type="datetime-local" value={newExpiresAt} onChange={(e) => setNewExpiresAt(e.target.value)} />
              <p className="text-[10px] text-muted-foreground">Leave empty = never expires</p>
            </div>
          </div>

          {/* View limit + duration */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="new-maxviews" className="flex items-center gap-1.5"><Eye className="size-3" /> Max Views Per User</Label>
              <Input id="new-maxviews" type="number" min={0} max={100} value={newMaxViews} onChange={(e) => setNewMaxViews(Number(e.target.value))} />
              <p className="text-[10px] text-muted-foreground">0 = unlimited views</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-duration" className="flex items-center gap-1.5"><Clock className="size-3" /> Slide Duration</Label>
              <div className="flex items-center gap-2">
                <Input id="new-duration" type="number" min={1000} max={30000} step={500} value={newDuration} onChange={(e) => setNewDuration(Number(e.target.value))} />
                <span className="shrink-0 text-xs text-muted-foreground">{(newDuration / 1000).toFixed(1)}s</span>
              </div>
            </div>
          </div>

          {/* Audience + fullscreen */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5"><Users className="size-3" /> Target Audience</Label>
              <div className="flex flex-wrap gap-1.5">
                {[{ v: "all", l: "Everyone" }, { v: "logged_in", l: "Logged in" }, { v: "logged_out", l: "Visitors" }].map((a) => (
                  <button key={a.v} type="button" onClick={() => setNewAudience(a.v)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${newAudience === a.v ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-muted"}`}>
                    {a.l}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5"><Maximize2 className="size-3" /> Fullscreen</Label>
              <div className="flex items-center gap-2">
                <Switch checked={newFullscreen} onCheckedChange={setNewFullscreen} />
                <span className="text-xs text-muted-foreground">{newFullscreen ? "Users can tap to expand" : "No fullscreen"}</span>
              </div>
            </div>
          </div>
        </div>

        <Button onClick={handleAdd} disabled={saving || uploading}>
          <Plus aria-hidden data-icon="inline-start" />
          {saving ? "Adding…" : "Add to Carousel"}
        </Button>
      </div>

      {/* ═══ Existing Entries ═══ */}
      {entries.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold">Carousel Items ({entries.length})</h2>

          <div className="space-y-2">
            {entries.map((entry, index) => (
              <div key={entry.id} className={`rounded-xl border transition-colors ${entry.active && !isExpired(entry) ? "border-border/70 bg-card" : "border-border/40 bg-muted/30 opacity-70"}`}>
                {/* ── Main row ── */}
                <div className="flex items-center gap-3 p-3">
                  {/* Reorder */}
                  <div className="flex shrink-0 flex-col gap-0.5">
                    <button type="button" onClick={() => moveItem(index, "up")} disabled={index === 0} className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30" aria-label="Move up">
                      <GripVertical className="size-3.5 rotate-90" />
                    </button>
                    <button type="button" onClick={() => moveItem(index, "down")} disabled={index === entries.length - 1} className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30" aria-label="Move down">
                      <GripVertical className="size-3.5 -rotate-90" />
                    </button>
                  </div>

                  {/* Thumbnail */}
                  <div className="size-14 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                    {entry.mediaType === "video" ? (
                      <div className="flex h-full items-center justify-center"><Film className="size-5 text-muted-foreground" /></div>
                    ) : (
                      <img src={entry.mediaUrl} alt={entry.title} className="h-full w-full object-cover" />
                    )}
                  </div>

                  {/* Info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium">{entry.title}</p>
                      <StatusBadge entry={entry} />
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-1">
                        {entry.mediaType === "video" ? <Film className="size-3" /> : <ImageIcon className="size-3" />}
                        {entry.mediaType}
                      </span>
                      {entry.linkUrl && <span className="flex items-center gap-1"><ExternalLink className="size-3" />linked</span>}
                      <span className="flex items-center gap-1"><Clock className="size-3" />{(entry.displayDurationMs / 1000).toFixed(1)}s</span>
                      {entry.maxViewsPerUser > 0 && <span className="flex items-center gap-1"><Eye className="size-3" />{entry.maxViewsPerUser}× max</span>}
                      {entry.expiresAt && <span className="flex items-center gap-1">Expires: {formatDateIST(entry.expiresAt)}</span>}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button type="button" onClick={() => setExpandedId(expandedId === entry.id ? null : entry.id)} className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Settings">
                      {expandedId === entry.id ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                    </button>
                    <Switch checked={entry.active} onCheckedChange={(v) => toggleField(entry.id, "active", v)} />
                    <button type="button" onClick={() => handleDelete(entry.id)} className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" aria-label="Delete">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>

                {/* ── Expanded settings ── */}
                {expandedId === entry.id && (
                  <ExpandedSettings
                    key={entry.id + entry.startsAt + entry.expiresAt}
                    entry={entry}
                    onSave={updateEntry}
                    onToggle={toggleField}
                  />
                )}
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
      {successMsg && <p className="text-sm font-medium text-emerald-500">{successMsg}</p>}
    </div>
  );
}
