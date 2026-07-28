import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ScanLine,
  Shield,
  XCircle,
} from "lucide-react";

import { getCurrentUser, isAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata = { title: "ID Verifications · Admin" };

export default async function AdminVerificationsPage() {
  if (!isAdmin(await getCurrentUser())) notFound();

  const requests = await db.campusVerificationRequest.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      prn: true,
      idCardUrl: true,
      barcodeValue: true,
      barcodeMatch: true,
      aiCollegeName: true,
      aiStudentName: true,
      aiPrn: true,
      aiCollegeMatch: true,
      aiConfidence: true,
      status: true,
      rejectionReason: true,
      reviewedAt: true,
      createdAt: true,
      user: { select: { id: true, name: true, email: true } },
      campus: { select: { id: true, name: true, slug: true } },
    },
  });

  const counts = {
    PENDING: 0,
    AUTO_APPROVED: 0,
    APPROVED: 0,
    REJECTED: 0,
  };
  for (const r of requests) {
    counts[r.status as keyof typeof counts]++;
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 md:px-6">
      <Link
        href="/admin"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" /> Admin
      </Link>
      <div className="mb-5 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
          <ScanLine className="size-5 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            ID Card Verifications
          </h1>
          <p className="text-sm text-muted-foreground">
            Review student ID card submissions for campuses using ID card
            verification
          </p>
        </div>
      </div>

      {/* Status summary */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatusBadge
          icon={<Clock className="size-4" />}
          label="Pending"
          count={counts.PENDING}
          color="amber"
        />
        <StatusBadge
          icon={<Shield className="size-4" />}
          label="Auto-Approved"
          count={counts.AUTO_APPROVED}
          color="blue"
        />
        <StatusBadge
          icon={<CheckCircle2 className="size-4" />}
          label="Approved"
          count={counts.APPROVED}
          color="green"
        />
        <StatusBadge
          icon={<XCircle className="size-4" />}
          label="Rejected"
          count={counts.REJECTED}
          color="red"
        />
      </div>

      {requests.length === 0 ? (
        <div className="rounded-xl border border-border/70 p-10 text-center">
          <ScanLine className="mx-auto mb-3 size-10 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">
            No verification requests yet.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <VerificationCard key={r.id} request={r} />
          ))}
        </div>
      )}
    </div>
  );
}

function StatusBadge({
  icon,
  label,
  count,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  count: number;
  color: "amber" | "blue" | "green" | "red";
}) {
  const colors = {
    amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    green: "bg-green-500/10 text-green-600 dark:text-green-400",
    red: "bg-red-500/10 text-red-600 dark:text-red-400",
  };
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-border/70 p-3">
      <span
        className={`grid size-8 shrink-0 place-content-center rounded-lg ${colors[color]}`}
      >
        {icon}
      </span>
      <div>
        <p className="text-lg font-bold tabular-nums">{count}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

function VerificationCard({
  request,
}: {
  request: {
    id: string;
    prn: string;
    idCardUrl: string;
    barcodeValue: string | null;
    barcodeMatch: boolean | null;
    aiCollegeName: string | null;
    aiStudentName: string | null;
    aiPrn: string | null;
    aiCollegeMatch: boolean | null;
    aiConfidence: string | null;
    status: string;
    rejectionReason: string | null;
    reviewedAt: Date | null;
    createdAt: Date;
    user: { id: string; name: string; email: string };
    campus: { id: string; name: string; slug: string };
  };
}) {
  const r = request;
  const statusConfig = {
    PENDING: {
      label: "Pending",
      icon: <Clock className="size-3.5" />,
      cls: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
    },
    AUTO_APPROVED: {
      label: "Auto-Approved",
      icon: <Shield className="size-3.5" />,
      cls: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
    },
    APPROVED: {
      label: "Approved",
      icon: <CheckCircle2 className="size-3.5" />,
      cls: "bg-green-500/10 text-green-700 dark:text-green-400",
    },
    REJECTED: {
      label: "Rejected",
      icon: <XCircle className="size-3.5" />,
      cls: "bg-red-500/10 text-red-700 dark:text-red-400",
    },
  };
  const st =
    statusConfig[r.status as keyof typeof statusConfig] ?? statusConfig.PENDING;

  return (
    <div className="rounded-xl border border-border/70 p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        {/* ID Card thumbnail */}
        <a
          href={r.idCardUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0"
        >
          <img
            src={r.idCardUrl}
            alt={`ID card for ${r.user.name}`}
            className="h-28 w-auto rounded-lg border border-border/50 object-cover transition-transform hover:scale-105"
          />
        </a>

        {/* Details */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold">{r.user.name}</h3>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}
            >
              {st.icon} {st.label}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {r.user.email} · {r.campus.name}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            PRN: <span className="font-mono font-medium">{r.prn}</span> ·
            Submitted {r.createdAt.toLocaleDateString()}
          </p>

          {/* AI results */}
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                r.barcodeMatch === true
                  ? "bg-green-500/10 text-green-700 dark:text-green-400"
                  : r.barcodeMatch === false
                    ? "bg-red-500/10 text-red-700 dark:text-red-400"
                    : "bg-muted text-muted-foreground"
              }`}
            >
              {r.barcodeMatch === true
                ? "✅"
                : r.barcodeMatch === false
                  ? "❌"
                  : "⚠️"}{" "}
              Barcode{r.barcodeValue ? `: ${r.barcodeValue}` : ""}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                r.aiCollegeMatch === true
                  ? "bg-green-500/10 text-green-700 dark:text-green-400"
                  : r.aiCollegeMatch === false
                    ? "bg-red-500/10 text-red-700 dark:text-red-400"
                    : "bg-muted text-muted-foreground"
              }`}
            >
              {r.aiCollegeMatch === true
                ? "✅"
                : r.aiCollegeMatch === false
                  ? "❌"
                  : "⚠️"}{" "}
              College{r.aiCollegeName ? `: ${r.aiCollegeName}` : ""}
            </span>
            {r.aiStudentName && (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 font-medium text-muted-foreground">
                👤 AI Name: {r.aiStudentName}
              </span>
            )}
            {r.aiPrn && (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 font-medium text-muted-foreground">
                🔢 AI PRN: {r.aiPrn}
              </span>
            )}
            {r.aiConfidence && (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 font-medium text-muted-foreground">
                Confidence: {r.aiConfidence}
              </span>
            )}
          </div>

          {r.rejectionReason && (
            <p className="mt-2 text-xs text-destructive">
              Reason: {r.rejectionReason}
            </p>
          )}
        </div>

        {/* Actions */}
        <VerificationActions requestId={r.id} status={r.status} />
      </div>
    </div>
  );
}

function VerificationActions({
  requestId,
  status,
}: {
  requestId: string;
  status: string;
}) {
  return (
    <div className="flex shrink-0 gap-2">
      {(status === "PENDING" || status === "REJECTED") && (
        <form action={`/api/admin/verifications/${requestId}`} method="POST">
          <input type="hidden" name="action" value="approve" />
          <ApproveButton requestId={requestId} />
        </form>
      )}
      {(status === "PENDING" ||
        status === "AUTO_APPROVED" ||
        status === "APPROVED") && (
        <RejectButton requestId={requestId} status={status} />
      )}
    </div>
  );
}

// Client action buttons — these use fetch so we avoid full-page navigations.
function ApproveButton({ requestId }: { requestId: string }) {
  return (
    <form
      action={async () => {
        "use server";
        // noop — client-side JS will handle this
      }}
    >
      <button
        type="button"
        data-approve-id={requestId}
        className="inline-flex h-8 items-center gap-1.5 rounded-md bg-green-600 px-3 text-xs font-medium text-white transition-colors hover:bg-green-700"
      >
        <CheckCircle2 className="size-3.5" /> Approve
      </button>
    </form>
  );
}

function RejectButton({
  requestId,
  status,
}: {
  requestId: string;
  status: string;
}) {
  const label =
    status === "AUTO_APPROVED" || status === "APPROVED" ? "Revoke" : "Reject";
  return (
    <button
      type="button"
      data-reject-id={requestId}
      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-red-600/10 px-3 text-xs font-medium text-red-700 transition-colors hover:bg-red-600/20 dark:text-red-400"
    >
      <XCircle className="size-3.5" /> {label}
    </button>
  );
}
