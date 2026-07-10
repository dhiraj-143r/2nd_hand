import { z } from "zod";

/**
 * Indian mobile number, normalized to E.164 (+91XXXXXXXXXX).
 * Accepts "9876543210", "+91 98765 43210", "09876543210", etc.
 * Empty string → null (used to clear the number).
 */
export const phoneSchema = z
  .string()
  .trim()
  .transform((raw, ctx) => {
    if (raw === "") return null;
    const digits = raw.replace(/[^\d]/g, "");
    const ten = digits.length === 12 && digits.startsWith("91")
      ? digits.slice(2)
      : digits.length === 11 && digits.startsWith("0")
        ? digits.slice(1)
        : digits;
    if (!/^[6-9]\d{9}$/.test(ten)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a valid 10-digit Indian mobile number",
      });
      return z.NEVER;
    }
    return `+91${ten}`;
  });
