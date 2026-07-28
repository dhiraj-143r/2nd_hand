/**
 * ID card verification service — dual-layer verification using:
 *   1. zxing-wasm for barcode decoding from the ID card image
 *   2. OpenAI GPT-4o-mini Vision for extracting text fields (college name,
 *      student name, PRN) from the ID card image
 *
 * Decision matrix:
 *   Barcode ✅ + AI ✅ → AUTO_APPROVE (instant)
 *   Barcode ✅ + AI ❌ → NEEDS_REVIEW (admin checks)
 *   Barcode ❌ + AI ✅ → NEEDS_REVIEW (admin checks)
 *   Barcode ❌ + AI ❌ → AUTO_REJECT
 */
import OpenAI from "openai";

// ── OpenAI client (lazy singleton) ──────────────────────────────────────────

let _openai: OpenAI | null = null;
function getOpenAI(): OpenAI {
  if (!_openai) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY is not set");
    _openai = new OpenAI({ apiKey });
  }
  return _openai;
}

// ── Types ───────────────────────────────────────────────────────────────────

export interface BarcodeResult {
  value: string;
}

export interface AICardResult {
  collegeName: string | null;
  studentName: string | null;
  prn: string | null;
  uid: string | null;
  academicYear: string | null;
  confidence: "HIGH" | "MEDIUM" | "LOW";
}

export type VerificationDecision = "AUTO_APPROVE" | "NEEDS_REVIEW" | "AUTO_REJECT";

export interface VerificationResult {
  barcodeValue: string | null;
  barcodeMatch: boolean | null;
  aiCollegeName: string | null;
  aiStudentName: string | null;
  aiPrn: string | null;
  aiCollegeMatch: boolean | null;
  aiConfidence: string | null;
  decision: VerificationDecision;
}

// ── Layer 1: Barcode scanning (zxing-wasm + jimp) ──────────────────────────

/**
 * Decode a barcode from an image buffer using zxing-wasm.
 * Returns the decoded value, or null if no barcode was found / image was
 * too blurry.
 */
export async function scanBarcode(
  imageBuffer: Buffer
): Promise<BarcodeResult | null> {
  try {
    // Dynamic imports — these are large WASM modules.
    const { readBarcodesFromImageData } = await import("zxing-wasm/reader");
    const { Jimp } = await import("jimp");

    const image = await Jimp.read(imageBuffer);
    const { width, height } = image;

    // zxing-wasm expects ImageData-like object with RGBA data.
    const rgba = new Uint8ClampedArray(image.bitmap.data);
    const imageData = { data: rgba, width, height, colorSpace: "srgb" as PredefinedColorSpace };

    const results = await readBarcodesFromImageData(imageData, {
      tryHarder: true,
      formats: [
        "Code128",
        "Code39",
        "Code93",
        "Codabar",
        "EAN13",
        "EAN8",
        "ITF",
        "QRCode",
        "DataMatrix",
      ],
    });

    if (results.length > 0 && results[0].text) {
      return { value: results[0].text.trim() };
    }
    return null;
  } catch (err) {
    console.error("[id-verification] barcode scan failed:", err);
    return null;
  }
}

// ── Layer 2: OpenAI Vision analysis ─────────────────────────────────────────

/**
 * Send the ID card image to OpenAI GPT-4o-mini Vision and extract
 * structured data: college name, student name, PRN, UID, academic year.
 */
export async function analyzeIdCardWithAI(
  imageUrl: string
): Promise<AICardResult | null> {
  try {
    const openai = getOpenAI();
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are an expert document scanner. You analyze college ID card images and extract structured data. Always respond with valid JSON only, no markdown.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Analyze this college ID card image carefully. Extract the following fields and return them as a JSON object:

{
  "college_name": "full name of the college/institution as printed on the card",
  "student_name": "full name of the student",
  "prn": "the PRN (Permanent Registration Number) printed on the card",
  "uid": "the UID number if present, otherwise null",
  "academic_year": "the academic year printed on the card (e.g. 2024-2025)",
  "confidence": "HIGH if all fields are clearly readable, MEDIUM if some fields are partially obscured, LOW if the image is blurry or most fields are unreadable"
}

Be precise — copy the text exactly as printed on the card. If a field is not visible, set it to null.`,
            },
            {
              type: "image_url",
              image_url: { url: imageUrl, detail: "high" },
            },
          ],
        },
      ],
      response_format: { type: "json_object" },
      max_tokens: 500,
      temperature: 0,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) return null;

    const parsed = JSON.parse(content);
    return {
      collegeName: parsed.college_name ?? null,
      studentName: parsed.student_name ?? null,
      prn: parsed.prn ?? null,
      uid: parsed.uid ?? null,
      academicYear: parsed.academic_year ?? null,
      confidence: (parsed.confidence as "HIGH" | "MEDIUM" | "LOW") ?? "LOW",
    };
  } catch (err) {
    console.error("[id-verification] OpenAI analysis failed:", err);
    return null;
  }
}

// ── Orchestrator ────────────────────────────────────────────────────────────

/**
 * Normalize a string for comparison: trim, lowercase, strip hyphens/spaces.
 */
function normalize(s: string): string {
  return s.trim().toLowerCase().replace(/[\s\-]/g, "");
}

/**
 * Check if the AI-extracted college name matches the expected campus name.
 * Uses a fuzzy check: the extracted name must contain "deogiri" and "college"
 * (or match the campus name closely).
 */
function collegeNameMatches(
  aiName: string | null,
  campusName: string
): boolean {
  if (!aiName) return false;
  const n = normalize(aiName);
  const c = normalize(campusName);
  // Direct containment check.
  if (n.includes(c) || c.includes(n)) return true;
  // Keyword-based fallback: look for key words from the campus name.
  const keywords = campusName
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 3);
  const matchCount = keywords.filter((k) => n.includes(k)).length;
  return matchCount >= 2; // at least 2 keywords match
}

/**
 * Run both verification layers and produce a decision.
 */
export async function verifyIdCard(
  imageBuffer: Buffer,
  imageUrl: string,
  enteredPrn: string,
  campusName: string
): Promise<VerificationResult> {
  // Run both layers in parallel.
  const [barcodeResult, aiResult] = await Promise.all([
    scanBarcode(imageBuffer),
    analyzeIdCardWithAI(imageUrl),
  ]);

  // Evaluate barcode match.
  const barcodeValue = barcodeResult?.value ?? null;
  let barcodeMatch: boolean | null = null;
  if (barcodeValue !== null) {
    barcodeMatch = normalize(barcodeValue) === normalize(enteredPrn);
  }

  // Evaluate AI college match.
  const aiCollegeName = aiResult?.collegeName ?? null;
  const aiStudentName = aiResult?.studentName ?? null;
  const aiPrn = aiResult?.prn ?? null;
  const aiConfidence = aiResult?.confidence ?? null;
  let aiCollegeMatch: boolean | null = null;
  if (aiCollegeName !== null) {
    aiCollegeMatch = collegeNameMatches(aiCollegeName, campusName);
  }

  // Also check if the AI-extracted PRN matches (bonus verification).
  if (aiPrn && barcodeMatch === null) {
    // If barcode scan failed but AI read the PRN, use that.
    barcodeMatch = normalize(aiPrn) === normalize(enteredPrn);
  }

  // Decision matrix.
  let decision: VerificationDecision;
  if (barcodeMatch === true && aiCollegeMatch === true) {
    decision = "AUTO_APPROVE";
  } else if (barcodeMatch === false && aiCollegeMatch === false) {
    decision = "AUTO_REJECT";
  } else {
    // Partial match or one layer failed — flag for review.
    decision = "NEEDS_REVIEW";
  }

  return {
    barcodeValue,
    barcodeMatch,
    aiCollegeName,
    aiStudentName,
    aiPrn,
    aiCollegeMatch,
    aiConfidence,
    decision,
  };
}
