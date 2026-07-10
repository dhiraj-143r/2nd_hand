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

    // Always run one bcrypt compare so unknown-email and wrong-password
    // take the same time.
    const hashToCheck = user?.passwordHash ?? (await getDummyPasswordHash());
    const passwordOk = await verifyPassword(password, hashToCheck);

    if (!user || !passwordOk) {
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
        "Please verify your college email before logging in."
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
