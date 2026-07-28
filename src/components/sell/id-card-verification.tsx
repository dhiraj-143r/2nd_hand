"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  CheckCircle2,
  Clock,
  Loader2,
  ScanLine,
  ShieldCheck,
  Upload,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ApiEnvelope {
  success: boolean;
  data?: {
    decision?: string;
    status?: string;
    message?: string;
    barcodeMatch?: boolean | null;
    aiCollegeMatch?: boolean | null;
    aiConfidence?: string | null;
    rejectionReason?: string | null;
  };
  error?: { code: string; message: string; fields?: Record<string, string> };
}

type VerificationState =
  | "form"       // initial upload form
  | "uploading"  // uploading the ID card image
  | "scanning"   // AI is analyzing the card
  | "approved"   // auto-approved
  | "pending"    // needs admin review
  | "rejected";  // rejected — can re-submit

/**
 * ID card verification component for campuses that use ID_CARD mode.
 * Shown instead of the sell form when the user isn't campus-verified.
 */
export function IdCardVerification({
  campusName,
  existingStatus,
  rejectionReason,
}: {
  campusName: string;
  existingStatus: string | null;
  rejectionReason: string | null;
}) {
  const router = useRouter();
  const [state, setState] = useState<VerificationState>(
    existingStatus === "PENDING"
      ? "pending"
      : existingStatus === "REJECTED"
        ? "rejected"
        : "form"
  );
  const [prn, setPrn] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(
    existingStatus === "REJECTED" ? rejectionReason : null
  );
  const [result, setResult] = useState<ApiEnvelope["data"] | null>(null);

  // Upload the image to the existing uploads endpoint.
  const uploadImage = useCallback(async (file: File): Promise<string | null> => {
    const form = new FormData();
    form.append("files", file);
    try {
      const res = await fetch("/api/uploads", { method: "POST", body: form });
      const json = await res.json();
      if (json.success && json.data?.files?.[0]?.url) {
        return json.data.files[0].url;
      }
      return null;
    } catch {
      return null;
    }
  }, []);

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setError(null);
    // Preview.
    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!imageFile) {
      setError("Please upload your ID card photo.");
      return;
    }
    if (!prn.trim()) {
      setError("Please enter your PRN number.");
      return;
    }

    // Step 1: Upload the image.
    setState("uploading");
    setError(null);
    const imageUrl = await uploadImage(imageFile);
    if (!imageUrl) {
      setError("Could not upload the image. Please try again.");
      setState("form");
      return;
    }

    // Step 2: Submit for verification.
    setState("scanning");
    try {
      const res = await fetch("/api/auth/verify-campus-idcard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idCardUrl: imageUrl, prn: prn.trim() }),
      });
      const body = (await res.json()) as ApiEnvelope;

      if (body.success && body.data) {
        setResult(body.data);
        if (body.data.decision === "AUTO_APPROVE") {
          setState("approved");
          setTimeout(() => router.refresh(), 2000);
        } else if (body.data.status === "PENDING") {
          setState("pending");
        } else {
          setState("rejected");
          setError(
            body.data.message ||
              "Could not verify your ID card. Please try again with a clearer photo."
          );
        }
      } else {
        setError(body.error?.message || "Verification failed. Please try again.");
        setState(body.error?.code === "ALREADY_PENDING" ? "pending" : "form");
      }
    } catch {
      setError("Network error. Please try again.");
      setState("form");
    }
  }

  function handleRetry() {
    setState("form");
    setError(null);
    setResult(null);
    setImageFile(null);
    setImagePreview(null);
    setPrn("");
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-10 md:px-6">
      <Card>
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex size-14 items-center justify-center rounded-full bg-primary/10">
            <ShieldCheck aria-hidden className="size-7 text-primary" />
          </div>
          <CardTitle className="text-xl">
            Verify your college ID to sell
          </CardTitle>
          <CardDescription>
            Upload your {campusName} ID card. Our AI will scan it instantly —
            verified students can start selling right away.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* ── Form State ── */}
          {(state === "form" || state === "rejected") && (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {/* Image upload */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="id-card-photo">ID Card Photo</Label>
                <label
                  htmlFor="id-card-photo"
                  className="group relative flex min-h-[160px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border/70 bg-muted/30 p-4 transition-colors hover:border-primary/50 hover:bg-muted/50"
                >
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="ID card preview"
                      className="max-h-[200px] rounded-lg object-contain"
                    />
                  ) : (
                    <>
                      <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
                        <Camera
                          aria-hidden
                          className="size-6 text-primary"
                        />
                      </div>
                      <p className="text-sm font-medium">
                        Tap to take a photo or upload
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Make sure the barcode and text are clearly visible
                      </p>
                    </>
                  )}
                  <input
                    id="id-card-photo"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={handleImageChange}
                  />
                </label>
              </div>

              {/* PRN input */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="prn-input">PRN Number</Label>
                <Input
                  id="prn-input"
                  type="text"
                  inputMode="numeric"
                  placeholder="e.g. 2425007834"
                  value={prn}
                  onChange={(e) => setPrn(e.target.value)}
                  maxLength={30}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Enter the PRN (Permanent Registration Number) printed on your
                  ID card
                </p>
              </div>

              {/* Error */}
              {error && (
                <div className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3">
                  <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                  <p className="text-sm text-destructive">{error}</p>
                </div>
              )}

              <Button type="submit" size="lg" className="w-full">
                <ScanLine aria-hidden data-icon="inline-start" />
                Verify &amp; Start Selling
              </Button>

              <p className="text-center text-xs text-muted-foreground">
                Buyers can browse and chat freely — verification is only for
                selling.
              </p>
            </form>
          )}

          {/* ── Uploading State ── */}
          {state === "uploading" && (
            <div className="flex flex-col items-center gap-4 py-8">
              <div className="relative flex size-16 items-center justify-center">
                <Upload className="size-7 text-primary animate-pulse" />
              </div>
              <p className="text-sm font-medium">Uploading your ID card...</p>
            </div>
          )}

          {/* ── Scanning State ── */}
          {state === "scanning" && (
            <div className="flex flex-col items-center gap-4 py-8">
              <div className="relative flex size-16 items-center justify-center">
                <Loader2 className="size-8 text-primary animate-spin" />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium">
                  Scanning your ID card...
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  AI is reading the barcode and verifying college details
                </p>
              </div>
            </div>
          )}

          {/* ── Approved State ── */}
          {state === "approved" && (
            <div className="flex flex-col items-center gap-4 py-8">
              <div className="flex size-16 items-center justify-center rounded-full bg-green-500/10">
                <CheckCircle2 className="size-8 text-green-600 dark:text-green-400" />
              </div>
              <div className="text-center">
                <p className="text-base font-semibold text-green-700 dark:text-green-400">
                  Verified!
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  You&apos;re a {campusName} student. Loading the sell form...
                </p>
              </div>
              {result && (
                <div className="flex flex-wrap justify-center gap-2">
                  {result.barcodeMatch && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-green-500/10 px-2.5 py-1 text-xs font-medium text-green-700 dark:text-green-400">
                      ✅ Barcode matched
                    </span>
                  )}
                  {result.aiCollegeMatch && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-green-500/10 px-2.5 py-1 text-xs font-medium text-green-700 dark:text-green-400">
                      ✅ College confirmed
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── Pending Review State ── */}
          {state === "pending" && (
            <div className="flex flex-col items-center gap-4 py-8">
              <div className="flex size-16 items-center justify-center rounded-full bg-amber-500/10">
                <Clock className="size-8 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="text-center">
                <p className="text-base font-semibold text-amber-700 dark:text-amber-400">
                  Under Review
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Your ID card is being reviewed. You&apos;ll be able to sell
                  once an admin approves it — usually within a few hours.
                </p>
              </div>
              {result && (
                <div className="flex flex-wrap justify-center gap-2 text-xs">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium ${
                      result.barcodeMatch
                        ? "bg-green-500/10 text-green-700 dark:text-green-400"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {result.barcodeMatch ? "✅" : "⚠️"} Barcode
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium ${
                      result.aiCollegeMatch
                        ? "bg-green-500/10 text-green-700 dark:text-green-400"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {result.aiCollegeMatch ? "✅" : "⚠️"} College
                  </span>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
