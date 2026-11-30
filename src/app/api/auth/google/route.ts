import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { authUrl, googleEnabled, STATE_COOKIE } from "@/lib/google";

// Start "Continue with Google": remember a random state, then send the user to Google.
export async function GET(req: NextRequest) {
  if (!googleEnabled) return NextResponse.redirect(new URL("/login?error=google_off", req.url));
  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(authUrl(req.nextUrl.origin, state));
  res.cookies.set(STATE_COOKIE, state, { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production", maxAge: 600 });
  return res;
}
