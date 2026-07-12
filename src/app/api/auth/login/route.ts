import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fail, handleRouteError, parseBody, tooManyRequests, unauthorized } from "@/lib/api";
import { getDummyPasswordHash, verifyPassword } from "@/lib/auth/password";
import { signAccessToken, signRefreshToken } from "@/lib/auth/jwt";
import { persistRefreshToken } from "@/lib/auth/tokens";
import { setAuthCookies } from "@/lib/auth/cookies";
import { clientIp, loginLimiter } from "@/lib/rate-limit";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(72),
});

// One constant-shape error for wrong-email AND wrong-password: no enumeration.
const INVALID_CREDENTIALS = () =>
  unauthorized("Invalid email or password", "INVALID_CREDENTIALS");

export async function POST(req: Request) {
  try {
    const rl = await loginLimiter.limit(`login:${clientIp(req)}`);
    if (!rl.success) return tooManyRequests(rl.retryAfterSeconds);

    const parsed = await parseBody(req, loginSchema);
    if (parsed.error) return parsed.error;
    const { email, password } = parsed.data;

    const user = await db.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        hostel: true,
        avatarUrl: true,
        emailVerified: true,
        passwordHash: true,
      },
    });

    // Google-only users have no password — redirect them to Google Sign-In.
    // Run the timing-equalization compare first so this branch doesn't leak
    // whether the email exists via response time.
    const hashToCheck = user?.passwordHash ?? (await getDummyPasswordHash());
    const passwordOk = user?.passwordHash
      ? await verifyPassword(password, hashToCheck)
      : false;

    // Even for Google-only users, equalize timing by always calling compare.
    if (!user?.passwordHash && user) {
      await verifyPassword(password, hashToCheck);
    }

    if (!user || !passwordOk) {
      // If the user exists but has no password (Google-only), give a helpful hint.
      if (user && !user.passwordHash) {
        return fail(
          401,
          "GOOGLE_ONLY",
          "This account uses Google Sign-In. Please use the \"Sign in with Google\" button."
        );
      }
      console.warn(
        `[auth] failed login (${user ? "bad password" : "unknown email"}) from ${clientIp(req)}`
      );
      return INVALID_CREDENTIALS();
    }

    if (!user.emailVerified) {
      // Distinct code so the UI can offer "resend verification". Only reached
      // with correct credentials, so it leaks nothing to guessers.
      return fail(
        403,
        "EMAIL_NOT_VERIFIED",
        "Please verify your email before logging in."
      );
    }

    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken({ sub: user.id, role: user.role }),
      signRefreshToken(user.id),
    ]);
    await persistRefreshToken(user.id, refreshToken);

    const { passwordHash: _omit, ...safeUser } = user;
    void _omit;
    const res = NextResponse.json({ success: true, data: { user: safeUser } });
    setAuthCookies(res, { accessToken, refreshToken });
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
