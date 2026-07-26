"use client";

import { useState } from "react";
import { Plus, Save, Trash2, Eye, EyeOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface AnnouncementItem {
  id: string;
  text: string;
  emoji: string | null;
  linkUrl: string | null;
  linkLabel: string | null;
  bgColor: string;
  textColor: string;
  campusId: string | null;
  priority: number;
  active: boolean;
  startsAt: string;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface Props {
  initial: AnnouncementItem[];
  campuses: { id: string; name: string }[];
}

export function AnnouncementsManager({ initial, campuses }: Props) {
  const [announcements, setAnnouncements] = useState(initial);
  const [showCreate, setShowCreate] = useState(false);

  // Create form state
  const [text, setText] = useState("");
  const [emoji, setEmoji] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [bgColor, setBgColor] = useState("#16a34a");
  const [textColor, setTextColor] = useState("#ffffff");
  const [campusId, setCampusId] = useState("ALL");
  const [priority, setPriority] = useState(0);
  const [expiresAt, setExpiresAt] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate() {
    if (!text.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/marketing/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: text.trim(),
          emoji: emoji.trim() || null,
          linkUrl: linkUrl.trim() || null,
          linkLabel: linkLabel.trim() || null,
          bgColor,
          textColor,
          campusId: campusId === "ALL" ? null : campusId,
          priority,
          active: true,
          expiresAt: expiresAt || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Failed to create.");
        return;
      }
      const a = json.data.announcement;
      setAnnouncements((prev) => [
        {
          ...a,
          startsAt: a.startsAt,
          expiresAt: a.expiresAt ?? null,
          createdAt: a.createdAt,
          updatedAt: a.updatedAt,
        },
        ...prev,
      ]);
      // Reset form
      setText("");
      setEmoji("");
      setLinkUrl("");
      setLinkLabel("");
      setBgColor("#16a34a");
      setTextColor("#ffffff");
      setCampusId("ALL");
      setPriority(0);
      setExpiresAt("");
      setShowCreate(false);
    } catch {
      setError("Network error.");
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(id: string, active: boolean) {
    try {
      const res = await fetch(`/api/admin/marketing/announcements/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active }),
      });
      if (res.ok) {
        setAnnouncements((prev) =>
          prev.map((a) => (a.id === id ? { ...a, active } : a))
        );
      }
    } catch {}
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this announcement?")) return;
    try {
      const res = await fetch(`/api/admin/marketing/announcements/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      }
    } catch {}
  }

  return (
    <div className="space-y-4">
      {/* Preview bar */}
      {announcements.filter((a) => a.active).length > 0 && (
        <div className="space-y-1.5">
          <Label>Live preview</Label>
          <div
            className="flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium"
            style={{
              backgroundColor: announcements.find((a) => a.active)?.bgColor ?? "#16a34a",
              color: announcements.find((a) => a.active)?.textColor ?? "#fff",
            }}
          >
            {announcements.find((a) => a.active)?.emoji && (
              <span className="mr-1.5">{announcements.find((a) => a.active)?.emoji}</span>
            )}
            {announcements.find((a) => a.active)?.text}
          </div>
        </div>
      )}

      {/* Announcement list */}
      <ul className="space-y-2">
        {announcements.map((a) => (
          <li
            key={a.id}
            className="flex items-center gap-3 rounded-xl border border-border/70 p-3"
          >
            <span
              className="size-3 shrink-0 rounded-full"
              style={{ backgroundColor: a.bgColor }}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {a.emoji && `${a.emoji} `}
                {a.text}
              </p>
              <p className="text-xs text-muted-foreground">
                Priority: {a.priority}
                {a.campusId && ` · Campus-specific`}
                {a.expiresAt && ` · Expires ${new Date(a.expiresAt).toLocaleDateString()}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleActive(a.id, !a.active)}
              className="shrink-0 text-muted-foreground hover:text-foreground"
              title={a.active ? "Deactivate" : "Activate"}
            >
              {a.active ? <Eye className="size-4 text-primary" /> : <EyeOff className="size-4" />}
            </button>
            <button
              type="button"
              onClick={() => handleDelete(a.id)}
              className="shrink-0 text-muted-foreground hover:text-destructive"
              title="Delete"
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
        {announcements.length === 0 && (
          <p className="rounded-xl border border-dashed border-border bg-card/50 px-4 py-8 text-center text-sm text-muted-foreground">
            No announcements yet. Create one below.
          </p>
        )}
      </ul>

      {/* Create form */}
      {showCreate ? (
        <div className="space-y-4 rounded-xl border border-border/70 p-4">
          <h3 className="text-sm font-semibold">New announcement</h3>

          <div className="space-y-1.5">
            <Label htmlFor="ann-text">Text</Label>
            <Textarea
              id="ann-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={300}
              rows={2}
              placeholder="23 items sold today on your campus!"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="ann-emoji">Emoji</Label>
              <Input
                id="ann-emoji"
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
                maxLength={10}
                placeholder="🔥"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ann-priority">Priority</Label>
              <Input
                id="ann-priority"
                type="number"
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value))}
                min={0}
                max={100}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="ann-link">Link URL <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Input
                id="ann-link"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ann-label">Link label</Label>
              <Input
                id="ann-label"
                value={linkLabel}
                onChange={(e) => setLinkLabel(e.target.value)}
                placeholder="Shop now →"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Background</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="size-9 cursor-pointer rounded-lg border border-border"
                />
                <Input value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="font-mono text-xs" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Text color</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  className="size-9 cursor-pointer rounded-lg border border-border"
                />
                <Input value={textColor} onChange={(e) => setTextColor(e.target.value)} className="font-mono text-xs" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="ann-campus">Campus</Label>
              <Select value={campusId} onValueChange={(v) => setCampusId(v as string)}>
                <SelectTrigger id="ann-campus" className="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All campuses</SelectItem>
                  {campuses.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ann-expires">Expires at <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Input
                id="ann-expires"
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex gap-2">
            <Button onClick={handleCreate} disabled={creating || !text.trim()}>
              <Save aria-hidden data-icon="inline-start" />
              {creating ? "Creating…" : "Create"}
            </Button>
            <Button variant="outline" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button onClick={() => setShowCreate(true)}>
          <Plus aria-hidden data-icon="inline-start" />
          New announcement
        </Button>
      )}
    </div>
  );
}
