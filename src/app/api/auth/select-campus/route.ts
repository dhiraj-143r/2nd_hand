/**
 * POST /api/auth/select-campus — assign a campus to the current user.
 *
 * Used after Google sign-in (or any login) when the user has no campus
 * assigned. The campus must exist and be active. Updates both campusId
 * and university, then re-issues BOTH access AND refresh tokens containing
 * the campusId so the middleware stops redirecting and the campus persists
 * across token refreshes.
 */
import { z } from "zod";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, handleRouteError, parseBody } from "@/lib/api";
import {
  signAccessToken,
  signRefreshToken,
} from "@/lib/auth/jwt";
import { persistRefreshToken } from "@/lib/auth/tokens";
import { setAuthCookies } from "@/lib/auth/cookies";

const selectCampusSchema = z.object({
  campusId: z.string().trim().min(1, "Select your campus"),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();

    const parsed = await parseBody(req, selectCampusSchema);
    if (parsed.error) return parsed.error;

    const campus = await db.campus.findFirst({
      where: { id: parsed.data.campusId, active: true },
      select: { id: true, name: true },
    });
    if (!campus) {
      return badRequest("That campus is not available. Please pick another.", {
        campusId: "Select a valid campus",
      });
    }

    await db.user.update({
      where: { id: user.id },
      data: {
        campusId: campus.id,
        university: campus.name,
      },
    });

    // Re-issue BOTH tokens with the campusId so:
    // 1. The access token lets the middleware pass them through immediately.
    // 2. The refresh token preserves campusId across silent refreshes,
    //    so the user is NEVER asked to pick a campus again.
    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken({
        sub: user.id,
        role: user.role ?? "USER",
        campusId: campus.id,
      }),
      signRefreshToken(user.id, campus.id),
    ]);
    await persistRefreshToken(user.id, refreshToken);

    const res = NextResponse.json({
      success: true,
      data: { campusId: campus.id, campusName: campus.name },
    });

    setAuthCookies(res, { accessToken, refreshToken });

    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
