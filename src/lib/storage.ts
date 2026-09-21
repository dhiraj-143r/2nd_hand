/**
 * Image storage abstraction.
 *
 * Selected by STORAGE_PROVIDER env ("local" | "s3", default "local").
 * The interface is intentionally shaped so an S3 presigned-upload provider can
 * be dropped in without touching any call site: routes only ever call
 * `save`/`remove` with opaque keys and receive public URLs back.
 */
import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export type ImageExt = "jpg" | "png" | "webp" | "gif" | "bmp" | "tiff" | "avif" | "heic";
export type VideoExt = "mp4" | "webm" | "mov";
/** Any extension our storage layer knows how to persist. */
export type UploadExt = ImageExt | VideoExt;

/**
 * ext -> mime, the single source of truth shared with sniffImageType() and the
 * presigned/video flows. `as const` keeps the image entries as literal types so
 * SniffedImage.mime stays narrow while video entries widen the map.
 */
const MIME_BY_EXT = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  bmp: "image/bmp",
  tiff: "image/tiff",
  avif: "image/avif",
  heic: "image/heic",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
} as const satisfies Record<UploadExt, string>;

export interface StoredFile {
  /** Public URL path clients can render, e.g. `/uploads/items/abc.webp`. */
  url: string;
  /** Provider-internal key (local: filename; s3: object key). */
  key: string;
}

export interface StorageProvider {
  /** Persist an image or video buffer, returning its public URL. */
  save(data: Buffer, ext: UploadExt): Promise<StoredFile>;
  /** Best-effort delete by public URL. Never throws. */
  remove(url: string): Promise<void>;
  /**
   * Presigned direct-upload handshake (S3-style) for images or videos. Local
   * provider returns null and callers fall back to a proxied upload route
   * (/api/uploads for images, /api/uploads/video for videos).
   */
  createPresignedUpload(
    ext: UploadExt,
    contentLength: number
  ): Promise<PresignedUpload | null>;
}

export interface PresignedUpload {
  uploadUrl: string;
  method: "PUT";
  headers: Record<string, string>;
  publicUrl: string;
  key: string;
}

/** cuid-ish collision-resistant id (timestamp + entropy), URL-safe. */
function createId(): string {
  return `c${Date.now().toString(36)}${randomBytes(8).toString("hex")}`;
}

const CACHE_CONTROL = "public, max-age=31536000, immutable";

// ---------------------------------------------------------------------------
// Local filesystem provider — dev + single-instance deployments.
// ---------------------------------------------------------------------------

const UPLOADS_PUBLIC_PREFIX = "/uploads/items";
const uploadsDir = () => path.join(process.cwd(), "public", "uploads", "items");

class LocalStorage implements StorageProvider {
  async save(data: Buffer, ext: UploadExt): Promise<StoredFile> {
    const dir = uploadsDir();
    await mkdir(dir, { recursive: true });
    const key = `${createId()}.${ext}`;
    await writeFile(path.join(dir, key), data);
    return { url: `${UPLOADS_PUBLIC_PREFIX}/${key}`, key };
  }

  async remove(url: string): Promise<void> {
    if (!url.startsWith(`${UPLOADS_PUBLIC_PREFIX}/`)) return; // not ours
    const key = path.basename(url); // strips any traversal attempts
    const target = path.join(uploadsDir(), key);
    // Defense-in-depth: never unlink outside the uploads dir.
    if (!target.startsWith(uploadsDir() + path.sep)) return;
    try {
      await unlink(target);
    } catch {
      // Best-effort: missing file is fine.
    }
  }

  async createPresignedUpload(): Promise<PresignedUpload | null> {
    return null; // local provider proxies uploads through /api/uploads
  }
}

// ---------------------------------------------------------------------------
// AWS S3 provider — multi-instance production (any task can serve any request).
//
// Env:
//   AWS_REGION  (required)  — bucket region.
//   S3_BUCKET   (required)  — target bucket.
//   S3_PREFIX   (optional)  — key prefix, default "items".
//   CDN_URL     (optional)  — CloudFront domain for public URLs; when unset,
//                             URLs fall back to the direct S3 endpoint.
// Credentials come from the default AWS provider chain (IAM task role in prod);
// no access keys are read or hardcoded here.
// ---------------------------------------------------------------------------

/** Normalized S3 config, read once from env. */
function readS3Config() {
  const region = process.env.AWS_REGION?.trim() || "";
  const bucket = process.env.S3_BUCKET?.trim() || "";
  const prefix = (process.env.S3_PREFIX?.trim() || "items").replace(/^\/+|\/+$/g, "");
  const cdnUrl = process.env.CDN_URL?.trim().replace(/\/+$/, "") || "";
  return { region, bucket, prefix, cdnUrl };
}

class S3Storage implements StorageProvider {
  private readonly region: string;
  private readonly bucket: string;
  private readonly prefix: string;
  private readonly cdnUrl: string;
  private readonly client: S3Client;

  constructor() {
    const { region, bucket, prefix, cdnUrl } = readS3Config();
    if (!bucket || !region) {
      // Fail fast on misconfiguration (only reachable when STORAGE_PROVIDER=s3).
      throw new Error(
        "S3 storage requires AWS_REGION and S3_BUCKET environment variables"
      );
    }
    this.region = region;
    this.bucket = bucket;
    this.prefix = prefix;
    this.cdnUrl = cdnUrl;
    this.client = new S3Client({ region });
  }

  /** Direct S3 endpoint base (used when no CDN is configured). */
  private get s3Base(): string {
    return `https://${this.bucket}.s3.${this.region}.amazonaws.com`;
  }

  private publicUrl(key: string): string {
    return `${this.cdnUrl || this.s3Base}/${key}`;
  }

  /** Map a public URL back to its object key, or null if not ours. */
  private keyFromUrl(url: string): string | null {
    for (const base of [this.cdnUrl, this.s3Base]) {
      if (base && url.startsWith(`${base}/`)) {
        return url.slice(base.length + 1);
      }
    }
    return null;
  }

  async save(data: Buffer, ext: UploadExt): Promise<StoredFile> {
    const key = `${this.prefix}/${createId()}.${ext}`;
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: data,
        ContentType: MIME_BY_EXT[ext],
        CacheControl: CACHE_CONTROL,
      })
    );
    return { url: this.publicUrl(key), key };
  }

  async remove(url: string): Promise<void> {
    const key = this.keyFromUrl(url);
    if (!key) return; // not ours
    try {
      await this.client.send(
        new DeleteObjectCommand({ Bucket: this.bucket, Key: key })
      );
    } catch {
      // Best-effort: a failed/absent delete must never throw to the caller.
    }
  }

  async createPresignedUpload(
    ext: UploadExt,
    contentLength: number
  ): Promise<PresignedUpload | null> {
    const key = `${this.prefix}/${createId()}.${ext}`;
    const mime = MIME_BY_EXT[ext];
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: mime,
      ContentLength: contentLength,
      CacheControl: CACHE_CONTROL,
    });
    const uploadUrl = await getSignedUrl(this.client, command, { expiresIn: 300 });
    return {
      uploadUrl,
      method: "PUT",
      headers: { "Content-Type": mime },
      publicUrl: this.publicUrl(key),
      key,
    };
  }
}

export const storage: StorageProvider =
  process.env.STORAGE_PROVIDER === "s3" ? new S3Storage() : new LocalStorage();

// ---------------------------------------------------------------------------
// Content sniffing — trust bytes, never the client's Content-Type header.
// ---------------------------------------------------------------------------

export interface SniffedImage {
  ext: ImageExt;
  mime: (typeof MIME_BY_EXT)[ImageExt];
}

/**
 * Identify image format by magic bytes.
 * Supports: JPEG, PNG, WebP, GIF, BMP, TIFF, AVIF, HEIC/HEIF.
 * Returns null for anything else.
 */
export function sniffImageType(buf: Buffer): SniffedImage | null {
  // JPEG: FF D8 FF
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: "jpg", mime: MIME_BY_EXT.jpg };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length >= 8 && PNG.every((b, i) => buf[i] === b)) {
    return { ext: "png", mime: MIME_BY_EXT.png };
  }
  // WebP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { ext: "webp", mime: MIME_BY_EXT.webp };
  }
  // GIF: GIF87a or GIF89a
  if (buf.length >= 6 && buf.toString("ascii", 0, 3) === "GIF") {
    return { ext: "gif", mime: MIME_BY_EXT.gif };
  }
  // BMP: BM
  if (buf.length >= 2 && buf[0] === 0x42 && buf[1] === 0x4d) {
    return { ext: "bmp", mime: MIME_BY_EXT.bmp };
  }
  // TIFF: II (little-endian) or MM (big-endian)
  if (
    buf.length >= 4 &&
    ((buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2a && buf[3] === 0x00) ||
      (buf[0] === 0x4d && buf[1] === 0x4d && buf[2] === 0x00 && buf[3] === 0x2a))
  ) {
    return { ext: "tiff", mime: MIME_BY_EXT.tiff };
  }
  // AVIF / HEIC / HEIF: ISO-BMFF with ftyp box
  if (buf.length >= 12 && buf.toString("ascii", 4, 8) === "ftyp") {
    const brand = buf.toString("ascii", 8, 12);
    if (brand === "avif" || brand === "avis") {
      return { ext: "avif", mime: MIME_BY_EXT.avif };
    }
    if (
      brand === "heic" ||
      brand === "heix" ||
      brand === "hevc" ||
      brand === "hevx" ||
      brand === "mif1"
    ) {
      return { ext: "heic", mime: MIME_BY_EXT.heic };
    }
  }
  return null;
}

export interface SniffedVideo {
  ext: VideoExt;
  mime: "video/mp4" | "video/webm" | "video/quicktime";
}

/**
 * Identify mp4/webm/quicktime(mov) by magic bytes; returns null otherwise.
 *   - WebM/Matroska: EBML header `1A 45 DF A3` at offset 0.
 *   - MP4/MOV (ISO-BMFF): `ftyp` box type at offset 4; the major brand at
 *     offset 8 disambiguates QuickTime (`qt  `) from generic MP4.
 * The client Content-Type is never trusted — bytes decide.
 */
export function sniffVideoType(buf: Buffer): SniffedVideo | null {
  if (
    buf.length >= 4 &&
    buf[0] === 0x1a &&
    buf[1] === 0x45 &&
    buf[2] === 0xdf &&
    buf[3] === 0xa3
  ) {
    return { ext: "webm", mime: MIME_BY_EXT.webm };
  }
  if (buf.length >= 12 && buf.toString("ascii", 4, 8) === "ftyp") {
    const brand = buf.toString("ascii", 8, 12);
    if (brand === "qt  ") return { ext: "mov", mime: MIME_BY_EXT.mov };
    return { ext: "mp4", mime: MIME_BY_EXT.mp4 };
  }
  return null;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Public bases (no trailing slash) that S3-hosted images can legitimately use. */
function s3PublicBases(): string[] {
  const { region, bucket, cdnUrl } = readS3Config();
  const bases: string[] = [];
  if (cdnUrl) bases.push(cdnUrl);
  if (bucket && region) bases.push(`https://${bucket}.s3.${region}.amazonaws.com`);
  return bases;
}

const LOCAL_OWNED_RE =
  /^\/uploads\/items\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/;

const GOOGLE_USERCONTENT_RE =
  /^https:\/\/[a-zA-Z0-9-]+\.googleusercontent\.com\//;

/**
 * True when a URL points at a file this app's storage produced.
 *
 * Matches both the local `/uploads/items/...` paths AND, when S3 is configured,
 * absolute URLs under the configured CDN_URL / S3 bucket base whose key sits in
 * the upload prefix and ends with a whitelisted image extension. Anything else
 * (arbitrary external URLs, non-image keys, query-string tricks) is rejected so
 * item/profile validators still block hot-linked or attacker-supplied URLs.
 */
export function isOwnedUploadUrl(url: string): boolean {
  if (LOCAL_OWNED_RE.test(url)) return true;
  if (GOOGLE_USERCONTENT_RE.test(url)) return true;

  const bases = s3PublicBases();
  if (bases.length === 0) return false;

  const { prefix } = readS3Config();
  const keyRe = new RegExp(
    `^${escapeRegExp(prefix)}/[A-Za-z0-9_-]+\\.(?:jpg|jpeg|png|webp)$`,
    "i"
  );

  for (const base of bases) {
    if (!url.startsWith(`${base}/`)) continue;
    const tail = url.slice(base.length + 1);
    // Anchored key regex rejects query strings / nested paths / bad extensions.
    if (keyRe.test(tail)) return true;
  }
  return false;
}
