/**
 * Item validation schemas — single source of truth shared by the API routes
 * (server enforcement) and the sell form (client-side inline errors), so the
 * two can never drift.
 *
 * Price contract: clients enter and send whole RUPEES (`priceRupees`);
 * the schema transforms to PAISE for storage. Responses always return
 * `price` in paise — format with formatPrice().
 */
import { z } from "zod";

// Mirror prisma enums as const tuples so both client and server can import
// them without pulling in @prisma/client on the browser bundle.
export const CATEGORIES = [
  "BOOKS",
  "ELECTRONICS",
  "FURNITURE",
  "CYCLE",
  "APPAREL",
  "KITCHEN",
  "SPORTS",
  "STATIONERY",
  "OTHER",
] as const;
export type CategoryValue = (typeof CATEGORIES)[number];

export const CONDITIONS = ["LIKE_NEW", "GOOD", "FAIR"] as const;
export type ConditionValue = (typeof CONDITIONS)[number];

export const CATEGORY_LABELS: Record<CategoryValue, string> = {
  BOOKS: "Books & Notes",
  ELECTRONICS: "Electronics",
  FURNITURE: "Furniture",
  CYCLE: "Cycles",
  APPAREL: "Clothing & Apparel",
  KITCHEN: "Kitchen & Appliances",
  SPORTS: "Sports & Fitness",
  STATIONERY: "Stationery",
  OTHER: "Everything else",
};

export const CONDITION_OPTIONS: {
  value: ConditionValue;
  label: string;
  description: string;
}[] = [
  {
    value: "LIKE_NEW",
    label: "Like new",
    description: "Barely used, no visible wear — works perfectly.",
  },
  {
    value: "GOOD",
    label: "Good",
    description: "Used with minor wear, fully functional.",
  },
  {
    value: "FAIR",
    label: "Fair",
    description: "Visible wear or small defects, still usable.",
  },
];

export const PRICE_MIN_RUPEES = 10;
export const PRICE_MAX_RUPEES = 100_000;
export const MAX_IMAGES = 6;

/** Whole-rupee price as entered by the seller (validated, NOT transformed). */
export const priceRupeesSchema = z
  .number({ message: "Enter a price in rupees" })
  .int("Price must be a whole rupee amount")
  .min(PRICE_MIN_RUPEES, `Minimum price is ₹${PRICE_MIN_RUPEES}`)
  .max(PRICE_MAX_RUPEES, "Maximum price is ₹1,00,000");

/**
 * Details the seller types in — used verbatim by the client form for
 * step-level validation (no transforms, so form state stays in rupees).
 */
export const itemDetailsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, "Title must be at least 4 characters")
    .max(80, "Title must be 80 characters or fewer"),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(2000, "Description must be 2000 characters or fewer"),
  priceRupees: priceRupeesSchema,
  category: z.enum(CATEGORIES, { message: "Pick a category" }),
  condition: z.enum(CONDITIONS, { message: "Pick a condition" }),
});
export type ItemDetailsInput = z.infer<typeof itemDetailsSchema>;

/**
 * Image URLs must be paths our own storage produced — never arbitrary
 * external URLs (prevents hot-linking junk / javascript: payloads).
 *
 * Two accepted shapes, matching the two storage providers:
 *   - local dev:  /uploads/items/<id>.<ext>
 *   - S3/CDN prod: https://<host>/<path>/<id>.<ext>  (e.g. the uploads bucket
 *     or a CloudFront domain). Restricted to https + an image extension so a
 *     crafted request still can't inject javascript: or non-image URLs. The
 *     server storage layer (isOwnedUploadUrl) is the authoritative owner check.
 */
export const uploadedImageUrlSchema = z
  .string()
  .regex(
    /^(?:\/uploads\/items\/[A-Za-z0-9_-]+|https:\/\/[A-Za-z0-9.-]+\/[A-Za-z0-9._/-]+)\.(?:jpg|jpeg|png|webp)$/,
    "Image URL must come from the upload endpoint"
  );

export const imagesSchema = z
  .array(uploadedImageUrlSchema)
  .min(1, "Add at least one photo")
  .max(MAX_IMAGES, `Maximum ${MAX_IMAGES} photos`);

/**
 * Optional listing video URL. Same ownership contract as images (local
 * `/uploads/items/...` path OR https S3/CDN URL) but restricted to the video
 * extensions we accept. Matched shapes mirror the two storage providers.
 */
export const uploadedVideoUrlSchema = z
  .string()
  .regex(
    /^(?:\/uploads\/items\/[A-Za-z0-9_-]+|https:\/\/[A-Za-z0-9.-]+\/[A-Za-z0-9._/-]+)\.(?:mp4|webm|mov)$/,
    "Video URL must come from the upload endpoint"
  );

/** Video upload constraints, shared by the video routes and the client uploader. */
export const VIDEO_MAX_BYTES = 50 * 1024 * 1024; // 50 MB per video
export const VIDEO_CONTENT_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;
export type VideoContentType = (typeof VIDEO_CONTENT_TYPES)[number];
/** Client-facing accept string for the <input type="file"> picker. */
export const VIDEO_ACCEPT = ".mp4,.webm,.mov,video/mp4,video/webm,video/quicktime";
/** contentType -> storage ext, used by the presigned + dev-fallback routes. */
export const VIDEO_EXT_BY_TYPE: Record<VideoContentType, "mp4" | "webm" | "mov"> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

/** POST /api/items — full create payload. `price` output is in PAISE. */
export const createItemSchema = itemDetailsSchema
  .extend({ images: imagesSchema, videoUrl: uploadedVideoUrlSchema.nullish() })
  .transform(({ priceRupees, ...rest }) => ({
    ...rest,
    price: priceRupees * 100, // rupees -> paise
  }));
export type CreateItemInput = z.output<typeof createItemSchema>;

/**
 * PATCH /api/items/:id — all fields optional; `images`, when present, is the
 * COMPLETE ordered list (first = cover). The server reconciles add/remove/
 * reorder against it. At least one field must be provided.
 */
export const updateItemSchema = itemDetailsSchema
  .partial()
  .extend({
    images: imagesSchema.optional(),
    videoUrl: uploadedVideoUrlSchema.nullish(),
  })
  .refine((v) => Object.values(v).some((f) => f !== undefined), {
    message: "Provide at least one field to update",
  })
  .transform(({ priceRupees, ...rest }) => {
    const out: {
      title?: string;
      description?: string;
      category?: CategoryValue;
      condition?: ConditionValue;
      images?: string[];
      videoUrl?: string | null;
      price?: number;
    } = { ...rest };
    if (priceRupees !== undefined) out.price = priceRupees * 100;
    return out;
  });
export type UpdateItemInput = z.output<typeof updateItemSchema>;

/** PATCH /api/items/:id/status — sellers can move between these three. */
export const updateItemStatusSchema = z.object({
  status: z.enum(["ACTIVE", "RESERVED", "SOLD"], {
    message: "Status must be ACTIVE, RESERVED or SOLD",
  }),
});
export type UpdateItemStatusInput = z.infer<typeof updateItemStatusSchema>;

/** Upload constraints shared by /api/uploads and the client uploader. */
export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024; // 5 MB per file
export const UPLOAD_MAX_FILES = MAX_IMAGES;
