"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import imageCompression from "browser-image-compression";
import { Camera, MessageCircle, Trash2 } from "lucide-react";

import { CATEGORIES } from "@/components/browse/constants";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface ProfileValues {
  name: string;
  hostel: string;
  bio: string;
  avatarUrl: string | null;
  phone: string;
  whatsappOptIn: boolean;
  alertCategories: string[];
}

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}

export function ProfileForm({ initial }: { initial: ProfileValues }) {
  const router = useRouter();
  const [values, setValues] = useState<ProfileValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  function set<K extends keyof ProfileValues>(key: K, value: ProfileValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    setSaved(false);
  }

  async function onPickAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-picking the same file
    if (!file) return;
    setErrors((prev) => ({ ...prev, avatarUrl: "" }));
    setUploading(true);
    try {
      let toUpload: File | Blob = file;
      try {
        toUpload = await imageCompression(file, {
          maxSizeMB: 1,
          maxWidthOrHeight: 512,
          useWebWorker: true,
        });
      } catch {
        // Compression is best-effort; fall back to the original file.
        toUpload = file;
      }
      const body = new FormData();
      body.append("files", toUpload, file.name);
      const res = await fetch("/api/uploads", { method: "POST", body });
      const json = await res.json().catch(() => null);
      const url: string | undefined = json?.data?.files?.[0]?.url;
      if (!res.ok || !json?.success || !url) {
        setErrors((prev) => ({
          ...prev,
          avatarUrl:
            json?.error?.message ?? "Could not upload photo. Try again.",
        }));
        return;
      }
      set("avatarUrl", url);
    } catch {
      setErrors((prev) => ({
        ...prev,
        avatarUrl: "Could not upload photo. Try again.",
      }));
    } finally {
      setUploading(false);
    }
  }

  function toggleCategory(category: string) {
    set(
      "alertCategories",
      values.alertCategories.includes(category)
        ? values.alertCategories.filter((c) => c !== category)
        : [...values.alertCategories, category]
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setErrors(
          json?.error?.fields ?? {
            form: json?.error?.message ?? "Could not save. Try again.",
          }
        );
        return;
      }
      setSaved(true);
      // Show the success message for 3 seconds, then redirect to browse.
      setTimeout(() => router.push("/browse"), 3000);
    } catch {
      setErrors({ form: "Network error. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {/* Avatar */}
      <div className="space-y-1.5">
        <Label>Profile photo</Label>
        <div className="flex items-center gap-4">
          <Avatar className="size-16">
            {values.avatarUrl ? (
              <AvatarImage src={values.avatarUrl} alt="" />
            ) : null}
            <AvatarFallback className="bg-primary/10 text-lg font-bold text-primary">
              {initials(values.name)}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={onPickAvatar}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading || busy}
              onClick={() => fileRef.current?.click()}
            >
              <Camera aria-hidden className="size-4" />
              {uploading ? "Uploading…" : "Change photo"}
            </Button>
            {values.avatarUrl && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={uploading || busy}
                onClick={() => set("avatarUrl", null)}
              >
                <Trash2 aria-hidden className="size-4" />
                Remove
              </Button>
            )}
          </div>
        </div>
        {errors.avatarUrl && (
          <p className="text-xs text-destructive">{errors.avatarUrl}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="profile-name">Name</Label>
        <Input
          id="profile-name"
          value={values.name}
          onChange={(e) => set("name", e.target.value)}
          maxLength={60}
          required
        />
        {errors.name && (
          <p className="text-xs text-destructive">{errors.name}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="profile-hostel">Hostel (optional)</Label>
        <Input
          id="profile-hostel"
          value={values.hostel}
          onChange={(e) => set("hostel", e.target.value)}
          maxLength={40}
          placeholder="e.g. Hostel C"
        />
        {errors.hostel && (
          <p className="text-xs text-destructive">{errors.hostel}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="profile-bio">Bio (optional)</Label>
        <Textarea
          id="profile-bio"
          value={values.bio}
          onChange={(e) => set("bio", e.target.value)}
          maxLength={300}
          rows={3}
          placeholder="Tell buyers a bit about yourself…"
        />
        <p className="text-right text-xs text-muted-foreground">
          {values.bio.length}/300
        </p>
        {errors.bio && <p className="text-xs text-destructive">{errors.bio}</p>}
      </div>

      {/* WhatsApp alerts */}
      <div className="space-y-3 rounded-xl border border-border/70 p-4">
        <div className="flex items-center gap-2">
          <MessageCircle aria-hidden className="size-4 text-primary" />
          <h3 className="text-sm font-semibold">WhatsApp alerts (optional)</h3>
        </div>
        <p className="text-xs text-muted-foreground">
          Get a WhatsApp message when new items you care about are posted. Your
          number is never shown to other students.
        </p>

        <div className="space-y-1.5">
          <Label htmlFor="profile-phone">WhatsApp number (optional)</Label>
          <Input
            id="profile-phone"
            type="tel"
            inputMode="numeric"
            value={values.phone}
            onChange={(e) => set("phone", e.target.value)}
            placeholder="e.g. 98765 43210"
            maxLength={16}
          />
          {errors.phone && (
            <p className="text-xs text-destructive">{errors.phone}</p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="profile-optin" className="cursor-pointer">
            Send me new-item alerts
          </Label>
          <Switch
            id="profile-optin"
            checked={values.whatsappOptIn}
            onCheckedChange={(checked) => set("whatsappOptIn", checked)}
            disabled={values.phone.trim() === ""}
          />
        </div>

        {values.whatsappOptIn && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium">
              Alert me about{" "}
              <span className="font-normal text-muted-foreground">
                (none selected = everything)
              </span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => {
                const active = values.alertCategories.includes(c.value);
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
        )}
      </div>

      {errors.form && <p className="text-sm text-destructive">{errors.form}</p>}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </Button>
        {saved && (
          <span className="text-sm font-medium text-green-600 dark:text-green-400">
            ✓ Profile saved! Redirecting to browse…
          </span>
        )}
      </div>
    </form>
  );
}
