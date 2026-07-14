import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentUser, isAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";

const schema = z.object({
  email: z.string().email(),
  title: z.string().max(40).optional().nullable(),
});

export async function POST(request: NextRequest) {
  try {
    if (!isAdmin(await getCurrentUser())) {
      return NextResponse.json(
        { success: false, error: { message: "Unauthorized" } },
        { status: 401 }
      );
    }

    const body = await request.json();
    const result = schema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { success: false, error: { message: "Invalid request data." } },
        { status: 400 }
      );
    }

    const { email, title } = result.data;
    const cleanedTitle = title?.trim() || null;

    // We look up the user by email
    const user = await db.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: { message: "No user found with that email address." },
        },
        { status: 404 }
      );
    }

    await db.user.update({
      where: { id: user.id },
      data: { campusRoleTitle: cleanedTitle },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Error setting campus role:", err);
    return NextResponse.json(
      { success: false, error: { message: "Internal server error." } },
      { status: 500 }
    );
  }
}
