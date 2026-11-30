import { NextRequest, NextResponse } from "next/server";
import { authConfigured, saveSession, verifyLogin } from "@/lib/auth";

// Brute-force guard: after 10 wrong passwords per IP, or 5 per email, wait 10 minutes
// (per server instance). Successful sign-ins are not counted and clear the email's count.
const fails = new Map<string, { n: number; t: number }>();
const WINDOW = 600_000;
const blocked = (key: string, max: number) => { const f = fails.get(key); return !!f && Date.now() - f.t < WINDOW && f.n >= max; };
function fail(key: string) {
  const f = fails.get(key), now = Date.now();
  fails.set(key, !f || now - f.t > WINDOW ? { n: 1, t: now } : { n: f.n + 1, t: f.t });
}
const res = (body: object, status = 200) => NextResponse.json(body, { status });

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return res({ ok: false, error: "Bad origin" }, 403);
  const body = await req.json().catch(() => ({}));

  if (body.action === "logout") { await saveSession(null); return res({ ok: true }); }
  if (body.action !== "login") return res({ ok: false, error: "Unknown action" }, 400);
  if (!authConfigured) return res({ ok: false, error: "Login is not set up yet. Add PORTAL_USERS in the server settings." }, 503);

  const email = String(body.email || "").trim().toLowerCase().slice(0, 200), password = String(body.password || "").slice(0, 200);
  if (!email || !password) return res({ ok: false, error: "Email and password are required" }, 400);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (blocked(ip, 10) || blocked("e:" + email, 5)) return res({ ok: false, error: "Too many attempts. Please wait a few minutes." }, 429);

  const s = verifyLogin(email, password);
  if (!s) { fail(ip); fail("e:" + email); return res({ ok: false, error: "Invalid email or password" }, 401); }
  fails.delete("e:" + email);
  await saveSession(s);
  return res({ ok: true });
}
