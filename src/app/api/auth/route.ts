import { NextRequest, NextResponse } from "next/server";
import { authConfigured, saveSession, verifyLogin } from "@/lib/auth";

// Brute-force guard: 10 attempts / 10 min per IP and 5 per email (per server instance).
const hits = new Map<string, { n: number; t: number }>();
function limited(key: string, max: number) {
  const now = Date.now(), h = hits.get(key);
  if (!h || now - h.t > 600_000) { hits.set(key, { n: 1, t: now }); return false; }
  return ++h.n > max;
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
  if (limited(ip, 10) || limited("e:" + email, 5)) return res({ ok: false, error: "Too many attempts. Please wait a few minutes." }, 429);

  const s = verifyLogin(email, password);
  if (!s) return res({ ok: false, error: "Invalid email or password" }, 401);
  await saveSession(s);
  return res({ ok: true });
}
