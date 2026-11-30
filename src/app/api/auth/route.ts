import { NextRequest, NextResponse } from "next/server";
import { auth, isAllowed, saveSession, type Session } from "@/lib/auth";

// Brute-force guard: 10 attempts / 10 min per IP and 5 per email (per server instance;
// Supabase also rate-limits sign-ins on its side).
const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string, max = 10) {
  const now = Date.now(), h = hits.get(ip);
  if (!h || now - h.t > 600_000) { hits.set(ip, { n: 1, t: now }); return false; }
  return ++h.n > max;
}

const ok = (data: object = {}) => NextResponse.json({ ok: true, ...data });
const DENIED = "This account does not have access to the portal. Please contact Stockifyy.";
/** Start a session only for accounts on the access list. */
async function start(s: Session) {
  if (!isAllowed(s.user.email)) return fail(DENIED, 403);
  await saveSession(s);
  return ok();
}
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

export async function POST(req: NextRequest) {
  // CSRF: only accept same-origin requests
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return fail("Bad origin", 403);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "");
  const email = String(body.email || "").trim().toLowerCase().slice(0, 200);
  const password = String(body.password || "").slice(0, 200);
  const base = req.nextUrl.origin;

  if (action === "logout") { await saveSession(null); return ok(); }
  if (limited(ip) || (email && limited("e:" + email, 5))) return fail("Too many attempts. Please wait a few minutes.", 429);

  try {
    switch (action) {
      case "login":
        if (!email || !password) return fail("Email and password are required");
        return start(await auth.login(email, password));
      case "signup":
        if (!isAllowed(email)) return fail(DENIED, 403);
        if (!email || password.length < 8) return fail("Enter a valid email and a password of at least 8 characters");
        await auth.signup(email, password, String(body.name || "").slice(0, 100), `${base}/auth/callback`);
        return ok({ message: "Account created. Check your email to confirm, then sign in." });
      case "recover":
        if (!email) return fail("Email is required");
        await auth.recover(email, `${base}/auth/callback`);
        return ok({ message: "If that email exists, a reset link has been sent." });
      case "tokens":
        return start(await auth.fromTokens(String(body.access_token), String(body.refresh_token)));
      case "google":
        return ok({ url: auth.googleUrl(`${base}/auth/callback`) });
      default:
        return fail("Unknown action");
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Something went wrong";
    return fail(/invalid/i.test(msg) ? "Invalid email or password" : msg, 401);
  }
}
