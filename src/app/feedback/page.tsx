"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ImagePlus, MessageSquareHeart, X, ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

const MAX_IMAGES = 3;

export default function FeedbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function addImages(files: FileList | null) {
    if (!files || files.length === 0) return;
    const room = MAX_IMAGES - images.length;
    const picked = Array.from(files).slice(0, room);
    if (picked.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      picked.forEach((f) => form.append("files", f));
      const res = await fetch("/api/uploads", { method: "POST", body: form });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error?.message ?? "Couldn't upload image.");
        return;
      }
      const urls = (json.data.files as { url: string }[]).map((f) => f.url);
      setImages((prev) => [...prev, ...urls].slice(0, MAX_IMAGES));
    } catch {
      setError("Couldn't upload image. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, images }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error?.message ?? "Couldn't send. Please try again.");
        return;
      }
      setSent(true);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-8 md:px-6">
      <Link href="/profile" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft aria-hidden className="size-4" />
        Profile
      </Link>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <MessageSquareHeart aria-hidden className="size-5 text-primary" />
            <CardTitle className="text-xl">Send feedback</CardTitle>
          </div>
          <CardDescription>
            Got a suggestion or found a bug? Tell us — it goes straight to the
            team and helps us make FARZii better for you.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sent ? (
            <div className="space-y-4 text-center">
              <p className="rounded-lg border border-primary/30 bg-accent/50 px-4 py-6 text-sm font-medium text-primary">
                🙏 Thanks for the feedback! We read every message.
              </p>
              <div className="flex justify-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setSent(false);
                    setMessage("");
                    setImages([]);
                  }}
                >
                  Send more
                </Button>
                <Button render={<Link href="/" />}>Back home</Button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={5}
                maxLength={2000}
                placeholder="What's on your mind? Ideas, problems, anything…"
                required
              />

              {/* Optional images */}
              <div className="space-y-2">
                {images.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {images.map((url) => (
                      <div
                        key={url}
                        className="relative size-16 overflow-hidden rounded-lg border border-border"
                      >
                        <Image
                          src={url}
                          alt=""
                          fill
                          sizes="64px"
                          className="object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setImages((prev) => prev.filter((u) => u !== url))
                          }
                          aria-label="Remove image"
                          className="absolute right-0.5 top-0.5 flex size-5 items-center justify-center rounded-full bg-background/90 text-foreground shadow"
                        >
                          <X aria-hidden className="size-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {images.length < MAX_IMAGES && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
                    <ImagePlus aria-hidden className="size-4" />
                    {uploading ? "Uploading…" : "Add photos (optional)"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      className="hidden"
                      disabled={uploading}
                      onChange={(e) => addImages(e.target.files)}
                    />
                  </label>
                )}
              </div>

              {error && <p className="text-sm text-destructive">{error}</p>}

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={busy || uploading || message.trim().length < 5}
              >
                {busy ? "Sending…" : "Send feedback"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
