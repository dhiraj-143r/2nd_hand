/**
 * POST /api/uploads/video — proxied single-video upload (LOCAL DEV path).
 *
 * In production (STORAGE_PROVIDER=s3) the client uploads directly to S3 via the
 * presigned URL from /api/uploads/video-url and never hits this route. In local
 * dev the storage layer can't presign, so the client falls back to posting the
 * file here and we persist it with LocalStorage.
 *
 * Accepts one `file` (multipart), max 50 MB, type verified by MAGIC BYTES
 * (mp4/webm/mov) — the client Content-Type is ignored.
 *
 * Response: { success: true, data: { url } }.
 */
import { requireUser } from "@/lib/auth/session";
import { badRequest, fail, handleRouteError, ok, tooManyRequests } from "@/lib/api";
import { sharedRateLimiter } from "@/lib/rate-limit";
import { sniffVideoType, storage } from "@/lib/storage";
import { VIDEO_MAX_BYTES } from "@/lib/validators/item";

/** 10 video uploads / hour / user. */
const videoUploadLimiter = sharedRateLimiter("video-upload-proxy", 10, 60 * 60_000);

export async function POST(req: Request) {
  try {
    const user = await requireUser();

    const rl = await videoUploadLimiter.limit(`video-upload-proxy:${user.id}`);
    if (!rl.success) return tooManyRequests(rl.retryAfterSeconds);

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return badRequest("Request must be multipart/form-data with a video file");
    }

    const file = [...form.getAll("file"), ...form.getAll("files")].find(
      (f): f is File => f instanceof File
    );
    if (!file) {
      return badRequest("Attach one video under the `file` field");
    }
    if (file.size > VIDEO_MAX_BYTES) {
      return fail(413, "FILE_TOO_LARGE", "The video must be 50 MB or smaller", {
        fields: { file: `${file.name || "video"} exceeds 50 MB` },
      });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const sniffed = sniffVideoType(buffer);
    if (!sniffed) {
      return fail(
        415,
        "UNSUPPORTED_MEDIA_TYPE",
        "Only MP4, WebM and MOV videos are allowed",
        {
          fields: {
            file: `${file.name || "video"} is not a valid MP4/WebM/MOV video`,
          },
        }
      );
    }

    const stored = await storage.save(buffer, sniffed.ext);
    return ok({ url: stored.url });
  } catch (err) {
    return handleRouteError(err);
  }
}
