import { NextRequest, NextResponse } from "next/server";
import { isUser, newSession, saveSession } from "@/lib/auth";
import { emailFromCode, googleEnabled, STATE_COOKIE } from "@/lib/google";

// Google sends the user back here. Only emails listed in PORTAL_USERS are let in.
export async function GET(req: NextRequest) {
  const back = (error?: string) => {
    const res = NextResponse.redirect(new URL(error ? `/login?error=${error}` : "/dashboard", req.url));
    res.cookies.delete(STATE_COOKIE);
    return res;
  };
  const q = req.nextUrl.searchParams, state = req.cookies.get(STATE_COOKIE)?.value;
  if (!googleEnabled) return back("google_off");
  if (!state || state !== q.get("state") || !q.get("code")) return back("google_failed");
  const email = await emailFromCode(q.get("code")!, req.nextUrl.origin).catch(() => null);
  if (!email) return back("google_failed");
  if (!isUser(email)) return back("no_access");
  await saveSession(newSession(email));
  return back();
}
