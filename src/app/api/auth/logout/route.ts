import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { handleRouteError } from "@/lib/api";
import { revokeRefreshToken } from "@/lib/auth/tokens";
import { clearAuthCookies, REFRESH_COOKIE } from "@/lib/auth/cookies";

export async function POST() {
  try {
    const store = await cookies();
    const rawToken = store.get(REFRESH_COOKIE)?.value;
    if (rawToken) {
      await revokeRefreshToken(rawToken); // server-side revocation, not just cookie deletion
    }

    // Idempotent: logging out while logged out is still a success.
    const res = NextResponse.json({ success: true, data: { loggedOut: true } });
    clearAuthCookies(res);
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
