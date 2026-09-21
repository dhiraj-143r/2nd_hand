/**
 * POST /api/uploads — multipart image upload for item listings.
 *
 * Accepts up to 6 files under the `files` field (a single `file` field also
 * works). Only jpeg/png/webp are accepted, verified by MAGIC BYTES — the
 * client-supplied Content-Type and filename are ignored. Max 5 MB per file.
 *
 * Response: { success: true, data: { files: [{ url }] } } in request order.
 *
 * When STORAGE_PROVIDER=s3 lands (Phase 10) this endpoint will hand out
 * presigned PUT URLs instead of proxying bytes — see storage.createPresignedUpload.
 */
import { requireUser } from "@/lib/auth/session";
import { badRequest, fail, handleRouteError, ok, tooManyRequests } from "@/lib/api";
import { sharedRateLimiter } from "@/lib/rate-limit";
import { type ImageExt, sniffImageType, storage } from "@/lib/storage";
import { UPLOAD_MAX_BYTES, UPLOAD_MAX_FILES } from "@/lib/validators/item";

/** 20 file uploads / minute / user */
const uploadLimiter = sharedRateLimiter("item-uploads", 20, 60_000);

export async function POST(req: Request) {
  try {
    const user = await requireUser();

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return badRequest("Request must be multipart/form-data with image files");
    }

    const files = [...form.getAll("files"), ...form.getAll("file")].filter(
      (f): f is File => f instanceof File
    );

    if (files.length === 0) {
      return badRequest("Attach at least one image under the `files` field");
    }
    if (files.length > UPLOAD_MAX_FILES) {
      return badRequest(`Maximum ${UPLOAD_MAX_FILES} files per request`);
    }

    // One rate-limit token per FILE (not per request) so a burst of 6-file
    // requests can't do 120 writes/min. Checked before any disk I/O.
    let rl = await uploadLimiter.limit(`uploads:${user.id}`);
    for (let i = 1; i < files.length && rl.success; i++) {
      rl = await uploadLimiter.limit(`uploads:${user.id}`);
    }
    if (!rl.success) return tooManyRequests(rl.retryAfterSeconds);

    // Validate everything first — reject the whole batch on any bad file so
    // the client never has to clean up half-uploaded state.
    const validated: { buffer: Buffer; ext: ImageExt }[] = [];
    for (const [i, file] of files.entries()) {
      if (file.size > UPLOAD_MAX_BYTES) {
        return fail(413, "FILE_TOO_LARGE", "Each image must be 5 MB or smaller", {
          fields: { [`files.${i}`]: `${file.name || "file"} exceeds 5 MB` },
        });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const sniffed = sniffImageType(buffer);
      if (!sniffed) {
        return fail(
          415,
          "UNSUPPORTED_MEDIA_TYPE",
          "Only JPEG, PNG, WebP, GIF, BMP, TIFF, AVIF and HEIC images are allowed",
          { fields: { [`files.${i}`]: `${file.name || "file"} is not a supported image format` } }
        );
      }
      validated.push({ buffer, ext: sniffed.ext });
    }

    const stored = [];
    for (const { buffer, ext } of validated) {
      stored.push(await storage.save(buffer, ext));
    }

    return ok({ files: stored.map(({ url }) => ({ url })) });
  } catch (err) {
    return handleRouteError(err);
  }
}
