import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Database, Files, HardDrive, Server } from "lucide-react";

import { NotFoundError, requireAdmin } from "@/lib/auth/session";
import { getStorageUsage } from "@/lib/storage-usage";

export const metadata = { title: "Storage" };
export const dynamic = "force-dynamic";

function Tile({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof Database;
  label: string;
  value: string | number;
  sub?: string;
}) {
  return (
    <div className="rounded-xl border border-border/70 bg-card p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon aria-hidden className="size-4" />
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p className="mt-1.5 text-2xl font-bold tabular-nums">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

export default async function AdminStoragePage() {
  try {
    await requireAdmin();
  } catch (err) {
    if (err instanceof NotFoundError) notFound();
    throw err;
  }

  const usage = await getStorageUsage();
  const isS3 = usage.provider === "s3";

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 md:px-6">
      <Link
        href="/admin"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" /> Admin
      </Link>
      <div className="mb-5 flex items-center gap-2">
        <HardDrive aria-hidden className="size-5 text-primary" />
        <h1 className="text-xl font-bold tracking-tight">Storage</h1>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tile
          icon={HardDrive}
          label="Total used"
          value={usage.humanReadable}
          sub={`${usage.totalBytes.toLocaleString()} bytes`}
        />
        <Tile icon={Files} label="Objects" value={usage.objectCount.toLocaleString()} />
        <Tile
          icon={Server}
          label="Provider"
          value={isS3 ? "Amazon S3" : "Local disk"}
          sub={isS3 ? "farzii.store bucket" : "public/uploads (dev)"}
        />
      </div>

      {usage.error && (
        <p className="mt-4 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {usage.error}
        </p>
      )}

      <p className="mt-6 rounded-xl border border-dashed border-border px-4 py-4 text-sm text-muted-foreground">
        {isS3 ? (
          <>
            Uploads are stored in Amazon S3, which scales automatically — there
            is no fixed capacity to run out of. Costs grow with usage, not a
            pre-provisioned limit.
          </>
        ) : (
          <>
            This is your local dev environment; images are written to
            <code className="mx-1 rounded bg-muted px-1 py-0.5 text-xs">
              public/uploads
            </code>
            . In production, uploads live in Amazon S3, which auto-scales — there
            is no fixed storage cap.
          </>
        )}
      </p>
    </div>
  );
}
