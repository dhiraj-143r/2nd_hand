"use client";

import { useCallback, useEffect, useState } from "react";
import { Megaphone, Send, Users } from "lucide-react";

import { CATEGORIES } from "@/components/browse/constants";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type Channel = "INAPP" | "WHATSAPP" | "EMAIL" | "PUSH";

const CHANNELS: { value: Channel; label: string }[] = [
  { value: "INAPP", label: "In-app" },
  { value: "PUSH", label: "Push notification" },
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "EMAIL", label: "Email" },
];

interface BroadcastResult {
  recipients: number;
  inapp: number;
  whatsapp: number;
  email: number;
  push: number;
  eligible: { whatsapp: number; email: number; push: number };
}

export function BroadcastForm({
  campuses,
}: {
  campuses: { id: string; name: string }[];
}) {
  const [campusId, setCampusId] = useState("ALL");
  const [categories, setCategories] = useState<string[]>([]);
  const [channels, setChannels] = useState<Channel[]>(["INAPP"]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const [preview, setPreview] = useState<number | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BroadcastResult | null>(null);

  // Recipient-count preview — refreshes when targeting changes.
  const loadPreview = useCallback(async () => {
    const params = new URLSearchParams({ campusId });
    if (categories.length) params.set("categories", categories.join(","));
    try {
      const res = await fetch(`/api/admin/broadcast?${params.toString()}`);
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) setPreview(json.data.recipients as number);
      else setPreview(null);
    } catch {
      setPreview(null);
    }
  }, [campusId, categories]);

  useEffect(() => {
    const t = setTimeout(loadPreview, 250);
    return () => clearTimeout(t);
  }, [loadPreview]);

  function toggleCategory(value: string) {
    setResult(null);
    setCategories((prev) =>
      prev.includes(value) ? prev.filter((c) => c !== value) : [...prev, value]
    );
  }

  function toggleChannel(value: Channel) {
    setResult(null);
    setChannels((prev) =>
      prev.includes(value) ? prev.filter((c) => c !== value) : [...prev, value]
    );
  }

  const canSend =
    title.trim().length >= 2 && body.trim().length >= 2 && channels.length > 0;

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campusId, categories, channels, title, body }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error?.message ?? "Could not send broadcast.");
        return;
      }
      setResult(json.data as BroadcastResult);
      setConfirmOpen(false);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const campusLabel =
    campusId === "ALL"
      ? "All campuses"
      : (campuses.find((c) => c.id === campusId)?.name ?? "campus");

  return (
    <div className="space-y-5">
      {/* Campus target */}
      <div className="space-y-1.5">
        <Label htmlFor="broadcast-campus">Campus</Label>
        <Select
          value={campusId}
          onValueChange={(v) => {
            setResult(null);
            setCampusId(v as string);
          }}
        >
          <SelectTrigger id="broadcast-campus" className="h-9 w-full">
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

      {/* Categories */}
      <div className="space-y-1.5">
        <p className="text-sm font-medium">
          Interests{" "}
          <span className="font-normal text-muted-foreground">
            (none = everyone in the campus)
          </span>
        </p>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => {
            const active = categories.includes(c.value);
            return (
              <button
                key={c.value}
                type="button"
                aria-pressed={active}
                onClick={() => toggleCategory(c.value)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Channels */}
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Channels</p>
        <div className="flex flex-wrap gap-4">
          {CHANNELS.map((ch) => (
            <Label
              key={ch.value}
              className="flex cursor-pointer items-center gap-2 text-sm font-normal"
            >
              <Checkbox
                checked={channels.includes(ch.value)}
                onCheckedChange={() => toggleChannel(ch.value)}
              />
              {ch.label}
            </Label>
          ))}
        </div>
      </div>

      {/* Title + message */}
      <div className="space-y-1.5">
        <Label htmlFor="broadcast-title">Title</Label>
        <Input
          id="broadcast-title"
          value={title}
          onChange={(e) => {
            setResult(null);
            setTitle(e.target.value);
          }}
          maxLength={120}
          placeholder="e.g. Campus fest this weekend"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="broadcast-body">Message</Label>
        <Textarea
          id="broadcast-body"
          value={body}
          onChange={(e) => {
            setResult(null);
            setBody(e.target.value);
          }}
          maxLength={2000}
          rows={5}
          placeholder="Write your announcement…"
        />
        <p className="text-right text-xs text-muted-foreground">
          {body.length}/2000
        </p>
      </div>

      {/* Recipients preview */}
      <div className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
        <Users aria-hidden className="size-4 text-muted-foreground" />
        <span>
          Reaches{" "}
          <span className="font-semibold">
            {preview === null ? "…" : preview}
          </span>{" "}
          {preview === 1 ? "student" : "students"} in {campusLabel}
        </span>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button
        type="button"
        disabled={!canSend}
        onClick={() => {
          setResult(null);
          setConfirmOpen(true);
        }}
      >
        <Megaphone aria-hidden data-icon="inline-start" />
        Review &amp; send
      </Button>

      {result && (
        <div className="space-y-1 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
          <p className="font-semibold">Broadcast sent</p>
          <p className="text-muted-foreground">
            Matched {result.recipients}{" "}
            {result.recipients === 1 ? "student" : "students"}.
          </p>
          <ul className="mt-1 space-y-0.5 text-muted-foreground">
            {channels.includes("INAPP") && (
              <li>In-app notifications created: {result.inapp}</li>
            )}
            {channels.includes("PUSH") && (
              <li>
                Push notifications sent: {result.push} of{" "}
                {result.eligible.push} with registered devices
              </li>
            )}
            {channels.includes("WHATSAPP") && (
              <li>
                WhatsApp sent: {result.whatsapp} of {result.eligible.whatsapp}{" "}
                with a phone number
              </li>
            )}
            {channels.includes("EMAIL") && (
              <li>
                Emails sent: {result.email} of {result.eligible.email}
              </li>
            )}
          </ul>
        </div>
      )}

      {/* Confirm dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send this broadcast?</DialogTitle>
            <DialogDescription>
              This will reach{" "}
              <span className="font-semibold text-foreground">
                {preview === null ? "…" : preview}
              </span>{" "}
              {preview === 1 ? "student" : "students"} in {campusLabel} via{" "}
              {channels
                .map((c) => CHANNELS.find((x) => x.value === c)?.label ?? c)
                .join(", ")}
              . This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg bg-muted/50 p-3 text-sm">
            <p className="font-medium">{title || "(no title)"}</p>
            <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
              {body || "(empty)"}
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button onClick={send} disabled={busy || !canSend}>
              <Send aria-hidden data-icon="inline-start" />
              {busy ? "Sending…" : "Send now"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
