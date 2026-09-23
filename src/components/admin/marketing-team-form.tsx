"use client";

import { useState, useEffect } from "react";
import { Trash2, Plus, Loader2, Save } from "lucide-react";

export function MarketingTeamForm() {
  const [emails, setEmails] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/admin/marketing-team")
      .then((r) => r.json())
      .then((d) => {
        if (d.data?.emails) setEmails(d.data.emails);
      })
      .catch(() => setMessage({ type: "error", text: "Failed to load emails" }))
      .finally(() => setLoading(false));
  }, []);

  const addEmail = () => {
    const trimmed = newEmail.trim().toLowerCase();
    if (!trimmed) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setMessage({ type: "error", text: "Invalid email format" });
      return;
    }
    if (emails.includes(trimmed)) {
      setMessage({ type: "error", text: "Email already in list" });
      return;
    }
    setEmails((prev) => [...prev, trimmed]);
    setNewEmail("");
    setMessage(null);
  };

  const removeEmail = (idx: number) => {
    setEmails((prev) => prev.filter((_, i) => i !== idx));
    setMessage(null);
  };

  const saveEmails = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/marketing-team", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emails }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "error", text: data.error || "Failed to save" });
      } else {
        setMessage({ type: "success", text: "Marketing team updated!" });
      }
    } catch {
      setMessage({ type: "error", text: "Network error" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Add email addresses of marketing team members. They&apos;ll get access to the
        <strong> Marketing</strong> and <strong>Broadcast</strong> sections only — no other admin pages.
        They don&apos;t need an ADMIN role; they just need a regular account with this email.
      </p>

      {/* Email list */}
      {emails.length > 0 && (
        <ul className="space-y-2">
          {emails.map((email, idx) => (
            <li
              key={email}
              className="flex items-center justify-between rounded-lg border border-border/70 px-4 py-2.5"
            >
              <span className="text-sm font-medium">{email}</span>
              <button
                type="button"
                onClick={() => removeEmail(idx)}
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                aria-label={`Remove ${email}`}
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {emails.length === 0 && (
        <div className="rounded-lg border border-dashed border-border/70 p-6 text-center text-sm text-muted-foreground">
          No marketing team members yet. Add one below.
        </div>
      )}

      {/* Add email input */}
      <div className="flex gap-2">
        <input
          type="email"
          placeholder="team@example.com"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addEmail())}
          className="flex-1 rounded-lg border border-border/70 bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
        />
        <button
          type="button"
          onClick={addEmail}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/20"
        >
          <Plus className="size-4" />
          Add
        </button>
      </div>

      {/* Save button */}
      <button
        type="button"
        onClick={saveEmails}
        disabled={saving}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
      >
        {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
        {saving ? "Saving…" : "Save changes"}
      </button>

      {/* Message */}
      {message && (
        <p
          className={`rounded-lg px-3 py-2 text-sm ${
            message.type === "success"
              ? "bg-green-500/10 text-green-700 dark:text-green-400"
              : "bg-destructive/10 text-destructive"
          }`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
