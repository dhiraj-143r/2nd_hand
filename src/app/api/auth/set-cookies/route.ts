import { NextResponse } from "next/server";
import { setAuthCookies } from "@/lib/auth/cookies";

export async function POST(req: Request) {
  try {
    const { accessToken, refreshToken } = await req.json();

    if (!accessToken || !refreshToken) {
      return NextResponse.json({ success: false, error: "Missing tokens" }, { status: 400 });
    }

    const res = NextResponse.json({ success: true });
    
    // Set the HttpOnly cookies on the response
    setAuthCookies(res, { accessToken, refreshToken });

    return res;
  } catch (error) {
    console.error("[set-cookies] Error:", error);
    return NextResponse.json({ success: false, error: "Server error" }, { status: 500 });
  }
}
