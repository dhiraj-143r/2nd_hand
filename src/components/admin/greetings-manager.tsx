"use client";

import { useState } from "react";
import { Eye, EyeOff, Plus, Save, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const TIME_SLOTS = [
  { value: "morning", label: "☀️ Morning (5am–12pm)" },
  { value: "afternoon", label: "🌤️ Afternoon (12pm–5pm)" },
  { value: "evening", label: "🌙 Evening (5pm–9pm)" },
  { value: "night", label: "🦉 Night (9pm–5am)" },
  { value: "return", label: "👋 Returning user" },
  { value: "post_purchase", label: "🎉 Post purchase" },
];

interface GreetingItem {
  id: string;
  timeSlot: string;
  text: string;
  subtext: string | null;
  emoji: string | null;
  active: boolean;
  priority: number;
}

interface Props {
  greetingEnabled: boolean;
  initial: GreetingItem[];
}

export function GreetingsManager({ greetingEnabled, initial }: Props) {
  const [enabled, setEnabled] = useState(greetingEnabled);
  const [greetings, setGreetings] = useState(initial);
  const [showCreate, setShowCreate] = useState(false);

  // Create form
  const [timeSlot, setTimeSlot] = useState("morning");
  const [text, setText] = useState("");
  const [subtext, setSubtext] = useState("");
  const [emoji, setEmoji] = useState("");
  const [priority, setPriority] = useState(0);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingToggle, setSavingToggle] = useState(false);

  async function handleToggleEnabled(value: boolean) {
    setEnabled(value);
    setSavingToggle(true);
    try {
      await fetch("/api/admin/marketing/splash", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ greetingEnabled: value }),
      });
    } catch {} finally {
      setSavingToggle(false);
    }
  }

  async function handleCreate() {
    if (!text.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/marketing/greetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timeSlot,
          text: text.trim(),
          subtext: subtext.trim() || null,
          emoji: emoji.trim() || null,
          active: true,
          priority,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Failed to create.");
        return;
      }
      setGreetings((prev) => [...prev, json.data.greeting]);
      setText("");
      setSubtext("");
      setEmoji("");
      setPriority(0);
      setShowCreate(false);
    } catch {
      setError("Network error.");
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(id: string, active: boolean) {
    try {
      await fetch(`/api/admin/marketing/greetings/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active }),
      });
      setGreetings((prev) => prev.map((g) => (g.id === id ? { ...g, active } : g)));
    } catch {}
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this greeting template?")) return;
    try {
      await fetch(`/api/admin/marketing/greetings/${id}`, { method: "DELETE" });
      setGreetings((prev) => prev.filter((g) => g.id !== id));
    } catch {}
  }

  // Group by timeSlot
  const grouped = TIME_SLOTS.map((slot) => ({
    ...slot,
    items: greetings.filter((g) => g.timeSlot === slot.value),
  }));

  return (
    <div className="space-y-5">
      {/* Master toggle */}
      <div className="flex items-center justify-between rounded-xl border border-border/70 p-4">
        <div>
          <p className="text-sm font-semibold">Personalized Greetings</p>
          <p className="text-sm text-muted-foreground">
            Show dynamic, time-based greetings on the homepage
          </p>
        </div>
        <Switch checked={enabled} onCheckedChange={handleToggleEnabled} disabled={savingToggle} />
      </div>

      {/* Preview */}
      <div className="space-y-1.5">
        <Label>Preview (for &quot;Dhiraj&quot; at current time)</Label>
        <div className="rounded-xl bg-gradient-to-r from-accent/60 to-background px-6 py-5">
          <p className="text-2xl font-bold">
            {greetings.find((g) => g.active)?.text.replace("{{name}}", "Dhiraj").replace("{{count}}", "12") ?? "Hey Dhiraj! 👋"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {greetings.find((g) => g.active)?.subtext?.replace("{{name}}", "Dhiraj").replace("{{count}}", "12") ?? "Check what's new on campus"}
          </p>
        </div>
      </div>

      {/* Templates by slot */}
      {grouped.map((slot) => (
        <div key={slot.value} className="space-y-2">
          <p className="text-sm font-semibold">{slot.label}</p>
          {slot.items.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-3 py-3 text-center text-xs text-muted-foreground">
              No templates for this slot
            </p>
          ) : (
            <ul className="space-y-1.5">
              {slot.items.map((g) => (
                <li
                  key={g.id}
                  className="flex items-center gap-3 rounded-lg border border-border/70 px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {g.emoji && `${g.emoji} `}{g.text}
                    </p>
                    {g.subtext && (
                      <p className="truncate text-xs text-muted-foreground">{g.subtext}</p>
                    )}
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">P{g.priority}</span>
                  <button
                    type="button"
                    onClick={() => toggleActive(g.id, !g.active)}
                    className="shrink-0 text-muted-foreground hover:text-foreground"
                  >
                    {g.active ? <Eye className="size-4 text-primary" /> : <EyeOff className="size-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(g.id)}
                    className="shrink-0 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}

      {/* Create form */}
      {showCreate ? (
        <div className="space-y-4 rounded-xl border border-border/70 p-4">
          <h3 className="text-sm font-semibold">New greeting template</h3>

          <div className="space-y-1.5">
            <Label>Time slot</Label>
            <Select value={timeSlot} onValueChange={(v) => setTimeSlot(v as string)}>
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIME_SLOTS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Greeting text</Label>
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={200}
              placeholder='Good morning, {{name}}! ☀️'
            />
            <p className="text-xs text-muted-foreground">
              Use <code className="rounded bg-muted px-1">{"{{name}}"}</code> for first name,{" "}
              <code className="rounded bg-muted px-1">{"{{count}}"}</code> for new items count
            </p>
          </div>

          <div className="space-y-1.5">
            <Label>Subtext <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Input
              value={subtext}
              onChange={(e) => setSubtext(e.target.value)}
              maxLength={200}
              placeholder="Check what's new on campus"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Emoji <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Input
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
                maxLength={10}
                placeholder="☀️"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Input
                type="number"
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value))}
                min={0}
                max={100}
              />
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex gap-2">
            <Button onClick={handleCreate} disabled={creating || !text.trim()}>
              <Save aria-hidden data-icon="inline-start" />
              {creating ? "Creating…" : "Create"}
            </Button>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
          </div>
        </div>
      ) : (
        <Button onClick={() => setShowCreate(true)}>
          <Plus aria-hidden data-icon="inline-start" />
          New greeting
        </Button>
      )}
    </div>
  );
}
