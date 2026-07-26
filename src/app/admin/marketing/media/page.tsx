import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Image } from "lucide-react";

import { getCurrentUser, isAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { MediaConfigForm } from "@/components/admin/media-config-form";

export const metadata = { title: "Promo Banners" };

export default async function MediaAdminPage() {
  if (!isAdmin(await getCurrentUser())) notFound();

  const media = await db.marketingMedia.findMany({
    orderBy: { position: "asc" },
  });

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 md:px-6">
      <Link
        href="/admin/marketing"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Marketing
      </Link>
      <div className="mb-5 flex items-center gap-2">
        <Image aria-hidden className="size-5 text-primary" />
        <h1 className="text-xl font-bold tracking-tight">Promo Banners</h1>
      </div>
      <p className="mb-5 text-sm text-muted-foreground">
        Upload promotional images and videos for the homepage carousel. Users can
        dismiss it with the × button. Reorder below — top item shows first.
      </p>

      {/* ── Admin Instructions Panel ── */}
      <div className="mb-6 rounded-xl border border-blue-500/20 bg-blue-500/5 p-4 text-sm">
        <h2 className="mb-3 font-semibold text-blue-400">📋 Media Guidelines</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="mb-1 font-medium text-foreground">📷 Images</p>
            <ul className="space-y-0.5 text-muted-foreground">
              <li>• Formats: <span className="font-medium text-foreground">JPEG, PNG, WebP</span></li>
              <li>• Max size: <span className="font-medium text-foreground">5 MB</span></li>
              <li>• Recommended: <span className="font-medium text-foreground">1200 × 400 px</span> (3:1 ratio)</li>
              <li>• Min width: <span className="font-medium text-foreground">800 px</span></li>
            </ul>
          </div>
          <div>
            <p className="mb-1 font-medium text-foreground">🎬 Videos</p>
            <ul className="space-y-0.5 text-muted-foreground">
              <li>• Formats: <span className="font-medium text-foreground">MP4, WebM</span></li>
              <li>• Max duration: <span className="font-medium text-foreground">30 seconds</span></li>
              <li>• Recommended: <span className="font-medium text-foreground">1280 × 420 px</span></li>
              <li>• Auto-plays muted, loops on mobile</li>
            </ul>
          </div>
        </div>
        <hr className="my-3 border-border/30" />
        <div>
          <p className="mb-1 font-medium text-foreground">⏱️ Carousel Behavior</p>
          <ul className="space-y-0.5 text-muted-foreground">
            <li>• Each slide displays for <span className="font-medium text-foreground">5 seconds</span> before auto-advancing</li>
            <li>• Users can <span className="font-medium text-foreground">swipe left/right</span> on mobile to navigate</li>
            <li>• The <span className="font-medium text-foreground">× button</span> hides the carousel for the current session</li>
            <li>• Carousel is <span className="font-medium text-foreground">hidden automatically</span> if no active media exists</li>
          </ul>
        </div>
        <hr className="my-3 border-border/30" />
        <div>
          <p className="mb-1 font-medium text-foreground">💡 Tips</p>
          <ul className="space-y-0.5 text-muted-foreground">
            <li>• Use high-contrast text overlays — the carousel adds a dark gradient</li>
            <li>• Keep important content centered — edges crop on narrow screens</li>
            <li>• Add a <span className="font-medium text-foreground">Link URL</span> to make banners clickable (e.g. <code className="rounded bg-muted px-1">/browse?category=books</code>)</li>
            <li>• For videos, paste the direct URL (S3/CDN link) instead of uploading</li>
          </ul>
        </div>
      </div>

      <MediaConfigForm
        initial={media.map((m) => ({
          id: m.id,
          title: m.title,
          mediaUrl: m.mediaUrl,
          mediaType: m.mediaType,
          linkUrl: m.linkUrl,
          linkLabel: m.linkLabel,
          position: m.position,
          active: m.active,
          campusId: m.campusId,
        }))}
      />
    </div>
  );
}
