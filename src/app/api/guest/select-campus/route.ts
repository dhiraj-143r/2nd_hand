/**
 * POST /api/guest/select-campus — store a campus choice for guest users.
 *
 * Unlike /api/auth/select-campus (which requires a login and writes to the DB),
 * this endpoint just validates the campus exists and sets a cookie. No auth
 * required — it's how first-time visitors pick their campus before browsing.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { handleRouteError, parseBody } from "@/lib/api";
import { setGuestCampusCookie } from "@/lib/auth/cookies";

const schema = z.object({
  campusId: z.string().trim().min(1, "Select your campus"),
});

export async function POST(req: Request) {
  try {
    const parsed = await parseBody(req, schema);
    if (parsed.error) return parsed.error;

    const campus = await db.campus.findFirst({
      where: { id: parsed.data.campusId, active: true },
      select: { id: true, name: true },
    });

    if (!campus) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "BAD_REQUEST",
            message: "That campus is not available.",
            fields: { campusId: "Select a valid campus" },
          },
        },
        { status: 400 }
      );
    }

    const res = NextResponse.json({
      success: true,
      data: { campusId: campus.id, campusName: campus.name },
    });

    setGuestCampusCookie(res, campus.id);

    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
