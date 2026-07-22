import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { handleRouteError, unauthorized } from "@/lib/api";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "@/lib/auth/jwt";
import { persistRefreshToken, rotateRefreshToken } from "@/lib/auth/tokens";
import { clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from "@/lib/auth/cookies";

function rejectAndClear(message: string): NextResponse {
  const res = unauthorized(message, "INVALID_REFRESH_TOKEN");
  clearAuthCookies(res);
  return res;
}

export async function POST() {
  try {
    const store = await cookies();
    const rawToken = store.get(REFRESH_COOKIE)?.value;
    if (!rawToken) return rejectAndClear("No refresh token");

    // 1. Cryptographic check (signature + expiry).
    const payload = await verifyRefreshToken(rawToken);
    if (!payload) return rejectAndClear("Invalid refresh token");

    // 2. DB check + rotation. A revoked-but-valid token means it was already
    //    rotated once — replay implies theft, so the whole family is revoked
    //    inside rotateRefreshToken().
    const rotation = await rotateRefreshToken(rawToken);
    if (!rotation.ok) {
      return rejectAndClear(
        rotation.reason === "reuse_detected"
          ? "Session revoked for security reasons. Please log in again."
          : "Session expired. Please log in again."
      );
    }

    const user = await db.user.findUnique({
      where: { id: rotation.userId },
      select: { id: true, role: true, emailVerified: true, campusId: true },
    });
    if (!user || !user.emailVerified) return rejectAndClear("Session invalid");

    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken({ sub: user.id, role: user.role, campusId: user.campusId }),
      signRefreshToken(user.id, user.campusId),
    ]);
    await persistRefreshToken(user.id, refreshToken);

    const res = NextResponse.json({ success: true, data: { refreshed: true } });
    setAuthCookies(res, { accessToken, refreshToken });
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
