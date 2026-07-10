/**
 * POST /api/uploads/video-url — presigned direct-to-S3 upload handshake for a
 * single listing video.
 *
 * Videos are large (up to 50 MB), so they are NEVER proxied through the app
 * server. The client asks for a short-lived presigned PUT URL, uploads the
 * bytes straight to S3, then submits the returned `publicUrl` with the listing.
 *
 * Body: { contentType: "video/mp4"|"video/webm"|"video/quicktime", sizeBytes }
 *
 * Response:
 *   - S3 configured:  { uploadUrl, publicUrl, method, headers }
 *   - Local dev (no presign): { fallback: true } — client POSTs the file to
 *     /api/uploads/video instead.
 */
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { handleRouteError, ok, parseBody, tooManyRequests } from "@/lib/api";
import { sharedRateLimiter } from "@/lib/rate-limit";
import { storage } from "@/lib/storage";
import {
  VIDEO_CONTENT_TYPES,
  VIDEO_EXT_BY_TYPE,
  VIDEO_MAX_BYTES,
} from "@/lib/validators/item";

/** 10 video handshakes / hour / user (mirrors the create-listing budget). */
const videoLimiter = sharedRateLimiter("video-upload", 10, 60 * 60_000);

const bodySchema = z.object({
  contentType: z.enum(VIDEO_CONTENT_TYPES, {
    message: "Videos must be MP4, WebM or MOV",
  }),
  sizeBytes: z
    .number({ message: "Provide the video size in bytes" })
    .int()
    .positive()
    .max(VIDEO_MAX_BYTES, "Videos must be 50 MB or smaller"),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();

    const rl = await videoLimiter.limit(`video-upload:${user.id}`);
    if (!rl.success) return tooManyRequests(rl.retryAfterSeconds);

    const parsed = await parseBody(req, bodySchema);
    if (parsed.error) return parsed.error;
    const { contentType, sizeBytes } = parsed.data;

    const ext = VIDEO_EXT_BY_TYPE[contentType];
    const presigned = await storage.createPresignedUpload(ext, sizeBytes);

    // Local dev (LocalStorage) can't presign — tell the client to use the
    // proxied dev route instead.
    if (!presigned) return ok({ fallback: true });

    return ok({
      uploadUrl: presigned.uploadUrl,
      publicUrl: presigned.publicUrl,
      method: presigned.method,
      headers: presigned.headers,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
