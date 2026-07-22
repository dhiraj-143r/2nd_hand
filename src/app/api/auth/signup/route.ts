import { z } from "zod";
import { db } from "@/lib/db";
import { NextResponse } from "next/server";
import { badRequest, fail, handleRouteError, ok, parseBody, tooManyRequests } from "@/lib/api";
import { hashPassword } from "@/lib/auth/password";
import { signAccessToken, signRefreshToken } from "@/lib/auth/jwt";
import { persistRefreshToken } from "@/lib/auth/tokens";
import { setAuthCookies } from "@/lib/auth/cookies";
import { clientIp, signupLimiter } from "@/lib/rate-limit";
import { phoneSchema } from "@/lib/validators/phone";

const signupSchema = z.object({
  campusId: z.string().trim().min(1, "Select your campus"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ message: "Enter a valid email address" }))
    .pipe(z.string().max(254, "Email is too long")),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password must be at most 72 characters") // bcrypt input limit
    .regex(/[A-Za-z]/, "Password must contain a letter")
    .regex(/[0-9]/, "Password must contain a number"),
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(60, "Name must be at most 60 characters"),
  hostel: z.string().trim().max(60, "Hostel name is too long").optional(),
  // Optional WhatsApp number — providing it opts the user into new-item
  // alerts (manageable anytime in /profile).
  phone: phoneSchema.optional(),
});

export async function POST(req: Request) {
  try {
    const rl = await signupLimiter.limit(`signup:${clientIp(req)}`);
    if (!rl.success) return tooManyRequests(rl.retryAfterSeconds);

    const parsed = await parseBody(req, signupSchema);
    if (parsed.error) return parsed.error;
    const { campusId, email, password, name, hostel, phone } = parsed.data;

    // Validate the campus exists and is active (no email domain check — any
    // email can sign up; college email verification is deferred to sell flow).
    const campus = await db.campus.findFirst({
      where: { id: campusId, active: true },
      select: { name: true },
    });
    if (!campus) {
      return badRequest("That campus is not available. Please pick another.", {
        campusId: "Select a valid campus",
      });
    }
    const campusName = campus.name;

    const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      // Domain-restricted campus app: usable message beats strict anti-enumeration here.
      return fail(
        400,
        "EMAIL_TAKEN",
        "An account with this email already exists. Try logging in instead."
      );
    }

    const passwordHash = await hashPassword(password);
    const user = await db.user.create({
      data: {
        email,
        passwordHash,
        name,
        hostel: hostel || null,
        campusId,
        // Keep `university` in sync with the campus name so existing UI that
        // surfaces the university label keeps working.
        university: campusName,
        phone: phone ?? null,
        // Giving a number at signup is an explicit opt-in to alerts.
        whatsappOptIn: Boolean(phone),
        emailVerified: true, // Bypass OTP verify
      },
      select: { id: true, email: true, role: true, campusId: true },
    });

    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken({ sub: user.id, role: user.role, campusId: user.campusId }),
      signRefreshToken(user.id, user.campusId),
    ]);
    await persistRefreshToken(user.id, refreshToken);

    const res = NextResponse.json({ success: true, data: { message: "Account created." } });
    setAuthCookies(res, { accessToken, refreshToken });
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
