/**
 * Storage usage reporting for the admin panel.
 *
 * In production (STORAGE_PROVIDER=s3) this sums the size and count of every
 * object in the configured S3 bucket via a paginated ListObjectsV2 sweep.
 * In local dev it walks the on-disk public/uploads directory instead.
 *
 * Everything is best-effort: any failure resolves to a result carrying an
 * `error` note (never throws) so the admin page can render regardless.
 *
 * NOTE for infra: the S3 branch needs the task role to allow `s3:ListBucket`
 * on the bucket. Without it the sweep fails and this returns an error note.
 */
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";

export interface StorageUsage {
  provider: "s3" | "local";
  objectCount: number;
  totalBytes: number;
  humanReadable: string;
  /** Present only when the sweep failed; the numbers are then best-effort. */
  error?: string;
}

/** Format a byte count into B / KB / MB / GB / TB with 1-2 significant digits. */
export function humanBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exp);
  const rounded = value >= 100 || exp === 0 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded} ${units[exp]}`;
}

async function getS3Usage(): Promise<StorageUsage> {
  const region = process.env.AWS_REGION?.trim() || "";
  const bucket = process.env.S3_BUCKET?.trim() || "";
  if (!bucket || !region) {
    return {
      provider: "s3",
      objectCount: 0,
      totalBytes: 0,
      humanReadable: "0 B",
      error: "AWS_REGION and S3_BUCKET must be set to measure S3 usage.",
    };
  }

  const client = new S3Client({ region });
  let objectCount = 0;
  let totalBytes = 0;
  let continuationToken: string | undefined;

  try {
    do {
      const res = await client.send(
        new ListObjectsV2Command({
          Bucket: bucket,
          ContinuationToken: continuationToken,
        })
      );
      for (const obj of res.Contents ?? []) {
        objectCount += 1;
        totalBytes += obj.Size ?? 0;
      }
      continuationToken = res.IsTruncated ? res.NextContinuationToken : undefined;
    } while (continuationToken);
  } catch (err) {
    return {
      provider: "s3",
      objectCount,
      totalBytes,
      humanReadable: humanBytes(totalBytes),
      error:
        err instanceof Error
          ? `Could not list the bucket (${err.message}). The task role may need s3:ListBucket.`
          : "Could not list the bucket. The task role may need s3:ListBucket.",
    };
  }

  return {
    provider: "s3",
    objectCount,
    totalBytes,
    humanReadable: humanBytes(totalBytes),
  };
}

/** Recursively sum file count + bytes under a directory. Missing dir → zeros. */
async function walkDir(dir: string): Promise<{ count: number; bytes: number }> {
  let count = 0;
  let bytes = 0;
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return { count, bytes }; // dir doesn't exist yet — nothing uploaded
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = await walkDir(full);
      count += sub.count;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      try {
        const s = await stat(full);
        count += 1;
        bytes += s.size;
      } catch {
        // best-effort: skip files we can't stat
      }
    }
  }
  return { count, bytes };
}

async function getLocalUsage(): Promise<StorageUsage> {
  try {
    const dir = path.join(process.cwd(), "public", "uploads");
    const { count, bytes } = await walkDir(dir);
    return {
      provider: "local",
      objectCount: count,
      totalBytes: bytes,
      humanReadable: humanBytes(bytes),
    };
  } catch (err) {
    return {
      provider: "local",
      objectCount: 0,
      totalBytes: 0,
      humanReadable: "0 B",
      error: err instanceof Error ? err.message : "Could not read local uploads.",
    };
  }
}

/** Report current storage usage for whichever provider is configured. */
export async function getStorageUsage(): Promise<StorageUsage> {
  return process.env.STORAGE_PROVIDER === "s3" ? getS3Usage() : getLocalUsage();
}
