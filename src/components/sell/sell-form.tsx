"use client";

/**
 * Multi-step sell wizard (photos → details → preview → published).
 * Also powers /sell/[id]/edit via `mode="edit"` + prefilled initial values.
 *
 * State never resets on navigation or server errors — validation failures
 * jump back to the offending step with inline field errors intact.
 */
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Loader2, MessageCircle, PartyPopper } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatPrice } from "@/lib/format";
import {
  itemDetailsSchema,
  MAX_IMAGES,
  type CategoryValue,
  type ConditionValue,
} from "@/lib/validators/item";
import {
  PhotoUploader,
  photoFromUrl,
  type SellPhoto,
} from "@/components/sell/photo-uploader";
import {
  DetailsStep,
  EMPTY_DETAILS,
  type ItemDetailsState,
} from "@/components/sell/details-step";
import { PreviewStep } from "@/components/sell/preview-step";
import { VideoUploader } from "@/components/sell/video-uploader";
import { WhatsappNudge } from "@/components/whatsapp-nudge";

const STEPS = [
  { key: "photos", label: "Photos" },
  { key: "details", label: "Details" },
  { key: "preview", label: "Preview" },
] as const;

export interface SellFormInitialItem {
  id: string;
  title: string;
  description: string;
  /** Whole rupees (paise / 100). */
  priceRupees: number;
  category: CategoryValue;
  condition: ConditionValue;
  images: string[];
  videoUrl?: string | null;
}

interface SellFormProps {
  seller: { name: string; hostel: string | null };
  /** If the seller already has a WhatsApp number, skip the nudge. */
  sellerPhone?: string | null;
  mode?: "create" | "edit";
  initialItem?: SellFormInitialItem;
}

type ApiEnvelope<T> = {
  success: boolean;
  data?: T;
  error?: { code: string; message: string; fields?: Record<string, string> };
};

/** Maps a server field-error key to the wizard step that owns it. */
function stepForField(field: string): number {
  return field.startsWith("images") || field.startsWith("files") ? 0 : 1;
}

/**
 * Session-storage key for sell-form draft. Survives Capacitor WebView
 * restarts (e.g. when the OS kills the WebView while the camera is open).
 */
const SELL_DRAFT_KEY = "farzii-sell-draft";

interface SellDraft {
  step: number;
  /** Only photos with server URLs survive (blob URLs die with the page). */
  photoUrls: string[];
  videoUrl: string | null;
  details: ItemDetailsState;
  whatsappPhone: string;
}

function loadDraft(): SellDraft | null {
  try {
    const raw = sessionStorage.getItem(SELL_DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SellDraft;
  } catch {
    return null;
  }
}

function saveDraft(draft: SellDraft) {
  try {
    sessionStorage.setItem(SELL_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Storage full or unavailable — ignore silently.
  }
}

function clearDraft() {
  try {
    sessionStorage.removeItem(SELL_DRAFT_KEY);
  } catch {}
}

export function SellForm({ seller, sellerPhone, mode = "create", initialItem }: SellFormProps) {
  const router = useRouter();

  // ---- Restore draft from sessionStorage (survives camera restarts) --------
  const [draft] = React.useState(() => (mode === "create" && !initialItem ? loadDraft() : null));

  const [step, setStep] = React.useState(draft?.step ?? 0);
  const [photos, setPhotos] = React.useState<SellPhoto[]>(() => {
    if (initialItem) return initialItem.images.map(photoFromUrl);
    if (draft?.photoUrls.length) return draft.photoUrls.map(photoFromUrl);
    return [];
  });
  const [videoUrl, setVideoUrl] = React.useState<string | null>(
    initialItem?.videoUrl ?? draft?.videoUrl ?? null
  );
  const [videoBusy, setVideoBusy] = React.useState(false);
  const [details, setDetails] = React.useState<ItemDetailsState>(() => {
    if (initialItem) {
      return {
        title: initialItem.title,
        description: initialItem.description,
        price: String(initialItem.priceRupees),
        category: initialItem.category,
        condition: initialItem.condition,
      };
    }
    if (draft?.details) return draft.details;
    return EMPTY_DETAILS;
  });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [publishedId, setPublishedId] = React.useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = React.useState(false);

  // WhatsApp phone — pre-filled from profile, optional, auto-saves on publish
  const [whatsappPhone, setWhatsappPhone] = React.useState(
    sellerPhone ?? draft?.whatsappPhone ?? ""
  );
  const [phoneSaved, setPhoneSaved] = React.useState(false);

  // ---- Auto-save draft to sessionStorage on every meaningful change --------
  React.useEffect(() => {
    // Don't save in edit mode or after publishing
    if (mode !== "create" || publishedId) return;
    const uploadedUrls = photos
      .filter((p) => p.status === "done" && p.url)
      .map((p) => p.url as string);
    saveDraft({
      step,
      photoUrls: uploadedUrls,
      videoUrl,
      details,
      whatsappPhone,
    });
  }, [step, photos, videoUrl, details, whatsappPhone, mode, publishedId]);

  const onDetailChange = (field: keyof ItemDetailsState, value: string) => {
    setDetails((prev) => ({ ...prev, [field]: value }));
    // Clear the error for the field being edited so feedback feels live.
    const errorKey = field === "price" ? "priceRupees" : field;
    setErrors((prev) => {
      if (!(errorKey in prev)) return prev;
      const next = { ...prev };
      delete next[errorKey];
      return next;
    });
  };

  const readyPhotos = photos.filter((p) => p.status === "done" && p.url);
  const photosBusy = photos.some(
    (p) => p.status === "processing" || p.status === "uploading"
  );

  const detailsCandidate = {
    title: details.title,
    description: details.description,
    priceRupees: /^\d+$/.test(details.price) ? Number(details.price) : NaN,
    category: details.category,
    condition: details.condition,
  };

  const validatePhotos = (): boolean => {
    if (readyPhotos.length === 0) {
      setErrors((prev) => ({ ...prev, images: "Add at least one photo to continue" }));
      return false;
    }
    if (photosBusy) {
      setErrors((prev) => ({
        ...prev,
        images: "Hang on — photos are still uploading",
      }));
      return false;
    }
    if (videoBusy) {
      setErrors((prev) => ({
        ...prev,
        images: "Hang on — your video is still uploading",
      }));
      return false;
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next.images;
      return next;
    });
    return true;
  };

  const validateDetails = (): boolean => {
    const parsed = itemDetailsSchema.safeParse(detailsCandidate);
    if (parsed.success) return true;
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "_";
      fieldErrors[key] ??= issue.message;
    }
    setErrors((prev) => ({ ...prev, ...fieldErrors }));
    return false;
  };

  const goNext = () => {
    setFormError(null);
    if (step === 0 && !validatePhotos()) return;
    if (step === 1 && !validateDetails()) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
    window.scrollTo({ top: 0 });
  };

  const goBack = () => {
    setFormError(null);
    setStep((s) => Math.max(s - 1, 0));
    window.scrollTo({ top: 0 });
  };

  const publish = async () => {
    if (!validatePhotos() || !validateDetails()) return;
    setSubmitting(true);
    setFormError(null);

    const payload = {
      title: details.title.trim(),
      description: details.description.trim(),
      priceRupees: Number(details.price),
      category: details.category,
      condition: details.condition,
      images: readyPhotos.map((p) => p.url as string),
      videoUrl,
    };

    // Auto-save WhatsApp number to profile (non-blocking, best-effort)
    const cleanedPhone = whatsappPhone.replace(/[^\d+]/g, "");
    if (cleanedPhone.length >= 10 && cleanedPhone !== sellerPhone) {
      fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanedPhone, whatsappOptIn: true }),
      }).catch(() => {}); // best-effort, don't block publishing
    }

    try {
      const isEdit = mode === "edit" && initialItem;
      const res = await fetch(isEdit ? `/api/items/${initialItem.id}` : "/api/items", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as ApiEnvelope<{ item: { id: string } }>;

      if (!res.ok || !json.success || !json.data) {
        const fieldErrors = json.error?.fields;
        if (fieldErrors && Object.keys(fieldErrors).length > 0) {
          setErrors((prev) => ({ ...prev, ...fieldErrors }));
          setStep(Math.min(...Object.keys(fieldErrors).map(stepForField)));
        }
        setFormError(json.error?.message ?? "Could not publish your listing. Try again.");
        return;
      }

      if (isEdit) {
        router.push("/my-listings");
        router.refresh();
        return;
      }
      setPublishedId(json.data.item.id);
      clearDraft();
      // Check if the API flagged this item as pending approval
      if ((json.data as any).pendingApproval) {
        setPendingApproval(true);
      }
      window.scrollTo({ top: 0 });
    } catch {
      setFormError("Network error — your listing was not published. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const resetForAnother = () => {
    clearDraft();
    setPublishedId(null);
    setPhotos([]);
    setVideoUrl(null);
    setVideoBusy(false);
    setDetails(EMPTY_DETAILS);
    setErrors({});
    setFormError(null);
    setStep(0);
    setPendingApproval(false);
    window.scrollTo({ top: 0 });
  };

  // ---- Published! ----------------------------------------------------------
  if (publishedId) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-16 text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-primary/10">
          {pendingApproval ? (
            <Clock className="size-8 text-amber-500" aria-hidden />
          ) : (
            <PartyPopper className="size-8 text-primary" aria-hidden />
          )}
        </div>
        <h1 className="mt-5 text-2xl font-bold text-foreground">
          {pendingApproval ? "Submitted for review" : "You\u0027re live!"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {pendingApproval ? (
            <>
              <span className="font-medium text-foreground">{details.title.trim()}</span>{" "}
              has been submitted and will be reviewed by the admin. It will go live
              once approved.
            </>
          ) : (
            <>
              <span className="font-medium text-foreground">{details.title.trim()}</span>{" "}
              is now listed at {formatPrice(Number(details.price) * 100)}. Buyers across
              campus can see it right away.
            </>
          )}
        </p>

        {/* Optional WhatsApp nudge — only if the seller hasn't set one yet */}
        {!sellerPhone && (
          <WhatsappNudge
            variant="card"
            hook="⚡ Get a WhatsApp ping when someone wants to buy this item"
            dismissKey="wa-nudge-sell"
            className="mt-6 text-left"
          />
        )}

        <div className="mt-8 flex flex-col gap-2">
          {!pendingApproval && (
            <Button
              size="lg"
              render={<Link href={`/items/${publishedId}`}>View listing</Link>}
            />
          )}
          <Button variant={pendingApproval ? "default" : "outline"} size="lg" onClick={resetForAnother}>
            List another item
          </Button>
          <Button variant="ghost" render={<Link href="/my-listings">Go to my listings</Link>} />
        </div>
        <p className="mt-6 text-xs text-muted-foreground">
          How was posting?{" "}
          <Link
            href="/feedback"
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            Share feedback
          </Link>{" "}
          <span className="text-muted-foreground/70">(optional)</span>
        </p>
      </div>
    );
  }

  // ---- Wizard --------------------------------------------------------------
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-6">
      <header className="mb-5">
        <Link
          href="/"
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden className="size-4" />
          Cancel
        </Link>
        <h1 className="text-xl font-bold text-foreground">
          {mode === "edit" ? "Edit listing" : "Sell an item"}
        </h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {STEPS[step].label} · step {step + 1} of {STEPS.length}
        </p>

        {/* Slim progress indicator */}
        <div className="mt-3 flex gap-1.5" role="presentation">
          {STEPS.map((s, i) => (
            <div
              key={s.key}
              className={cn(
                "h-1 flex-1 rounded-full transition-colors",
                i <= step ? "bg-primary" : "bg-border"
              )}
            />
          ))}
        </div>
      </header>

      <div aria-live="polite">
        {step === 0 && (
          <section aria-label="Photos">
            <h2 className="mb-1 text-base font-semibold text-foreground">
              Add photos
            </h2>
            <p className="mb-4 text-sm text-muted-foreground">
              Clear, well-lit photos sell up to 3× faster. Add up to {MAX_IMAGES}.
            </p>
            <PhotoUploader photos={photos} setPhotos={setPhotos} error={errors.images} />

            <div className="mt-5">
              <h3 className="mb-1 text-sm font-semibold text-foreground">
                Video walkthrough
              </h3>
              <p className="mb-3 text-sm text-muted-foreground">
                A short clip helps buyers see condition and function. Optional.
              </p>
              <VideoUploader
                value={videoUrl}
                onChange={setVideoUrl}
                onBusyChange={setVideoBusy}
              />
            </div>
          </section>
        )}

        {step === 1 && (
          <section aria-label="Details">
            <h2 className="mb-4 text-base font-semibold text-foreground">
              Describe your item
            </h2>
            <DetailsStep details={details} errors={errors} onChange={onDetailChange} />
          </section>
        )}

        {step === 2 && details.category && details.condition && (
          <PreviewStep
            title={details.title.trim()}
            description={details.description.trim()}
            priceRupees={Number(details.price)}
            category={details.category}
            condition={details.condition}
            images={readyPhotos.map((p) => p.url as string)}
            seller={seller}
          />
        )}

        {/* WhatsApp phone field — always visible on Preview step */}
        {step === 2 && (
          <section className="mt-5 rounded-xl border border-border bg-card/50 p-4">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
                <MessageCircle className="size-4.5 text-green-600 dark:text-green-400" />
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                {sellerPhone ? (
                  <>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">
                        WhatsApp alerts enabled
                      </p>
                      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-[0.6875rem] font-medium text-green-700 dark:bg-green-900/30 dark:text-green-400">
                        <CheckCircle2 className="size-3" /> Active
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Buyers will reach you instantly at <span className="font-medium text-foreground">{sellerPhone}</span>. Manage in your profile.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-semibold text-foreground">
                      Add WhatsApp to get instant buyer inquiries
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Items with WhatsApp sell 3× faster! Completely optional.
                    </p>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="sell-whatsapp" className="sr-only">
                        WhatsApp Number
                      </Label>
                      <Input
                        id="sell-whatsapp"
                        type="tel"
                        inputMode="numeric"
                        placeholder="+91 98765 43210"
                        value={whatsappPhone}
                        onChange={(e) => setWhatsappPhone(e.target.value)}
                        className="h-9 text-sm"
                        maxLength={16}
                      />
                      <p className="text-[0.6875rem] text-muted-foreground">
                        Never shared with buyers. Saved to your profile. Manage anytime.
                      </p>
                    </div>
                  </>
                )}
              </div>
            </div>
          </section>
        )}
      </div>

      {formError && (
        <p role="alert" className="mt-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {formError}
        </p>
      )}

      <footer className="mt-6 flex items-center justify-between gap-3">
        {step > 0 ? (
          <Button variant="outline" size="lg" onClick={goBack} disabled={submitting}>
            <ArrowLeft data-icon="inline-start" aria-hidden />
            Back
          </Button>
        ) : (
          <span />
        )}

        {step < STEPS.length - 1 ? (
          // Never disabled without a reason: clicking runs validation and
          // surfaces inline errors, which beats a silently dead button.
          <Button size="lg" onClick={goNext}>
            {step === 0 && (photosBusy || videoBusy) ? (
              <>
                <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden />
                Uploading…
              </>
            ) : (
              <>
                Next
                <ArrowRight data-icon="inline-end" aria-hidden />
              </>
            )}
          </Button>
        ) : (
          <Button size="lg" onClick={publish} disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden />
                Publishing…
              </>
            ) : (
              <>
                <CheckCircle2 data-icon="inline-start" aria-hidden />
                {mode === "edit" ? "Save changes" : "Publish listing"}
              </>
            )}
          </Button>
        )}
      </footer>
    </div>
  );
}
