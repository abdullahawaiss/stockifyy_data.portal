import "server-only";
import { cookies } from "next/headers";

// Public (anon) Supabase key from the Stockifyy web app — safe to ship, not a secret.
const SUPABASE_URL = process.env.SUPABASE_URL || "https://pvhbqsysgcirarbnikpo.supabase.co";
const ANON_KEY = process.env.SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB2aGJxc3lzZ2NpcmFyYm5pa3BvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU0MzA3MzksImV4cCI6MjExMTAwNjczOX0.j0iStlQaCh7XeJ2-Pcm8CfyE--OLizIEESOKqkCzS8M";
export const API_URL = process.env.STOCKIFYY_API_URL || "https://portal.stockifyy.com";

export const COOKIE = "sfy_session";

/** Optional access list: ALLOWED_EMAILS="a@x.com,b@y.com". Empty = every Stockifyy account may sign in. */
const ALLOWED = (process.env.ALLOWED_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
export const isAllowed = (email?: string) => !ALLOWED.length || ALLOWED.includes((email || "").toLowerCase());
const PROJECT_REF = new URL(SUPABASE_URL).hostname.split(".")[0];

export type Session = { access_token: string; refresh_token: string; expires_at: number; user: { id: string; email: string } };

/** Call a Supabase auth endpoint. Returns parsed JSON or throws with a safe message. */
async function supabase(path: string, body: unknown, token?: string) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { apikey: ANON_KEY, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error_description || data.msg || data.message || "Request failed");
  return data;
}

function toSession(d: { access_token: string; refresh_token: string; expires_at?: number; expires_in?: number; user: { id: string; email: string } }): Session {
  return {
    access_token: d.access_token,
    refresh_token: d.refresh_token,
    expires_at: d.expires_at ?? Math.floor(Date.now() / 1000) + (d.expires_in ?? 3600),
    user: { id: d.user.id, email: d.user.email },
  };
}

export const auth = {
  login: async (email: string, password: string) => toSession(await supabase("token?grant_type=password", { email, password })),
  refresh: async (refresh_token: string) => toSession(await supabase("token?grant_type=refresh_token", { refresh_token })),
  signup: (email: string, password: string, name: string, redirect: string) =>
    supabase(`signup?redirect_to=${encodeURIComponent(redirect)}`, { email, password, data: { full_name: name } }),
  recover: (email: string, redirect: string) => supabase(`recover?redirect_to=${encodeURIComponent(redirect)}`, { email }),
  /** Verify tokens returned by an OAuth redirect before trusting them. */
  fromTokens: async (access_token: string, refresh_token: string) => {
    const user = await supabase("user", undefined, access_token);
    return toSession({ access_token, refresh_token, user });
  },
  googleUrl: (redirect: string) => `${SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirect)}`,
};

const encode = (s: Session) => Buffer.from(JSON.stringify(s)).toString("base64url");

export function readSession(raw?: string): Session | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(Buffer.from(raw, "base64url").toString());
    return s?.access_token && s?.refresh_token ? s : null;
  } catch { return null; }
}

export async function saveSession(s: Session | null) {
  const jar = await cookies();
  if (!s) return jar.delete(COOKIE);
  jar.set(COOKIE, encode(s), {
    httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 30,
  });
}

/** Current session. In route handlers pass refresh=true to renew an expiring access token. */
export async function getSession(refresh = false): Promise<Session | null> {
  const s = readSession((await cookies()).get(COOKIE)?.value);
  if (!s || !isAllowed(s.user.email)) return null;
  if (!refresh) return s;
  if (s.expires_at - 60 > Date.now() / 1000) return s;
  try {
    const fresh = await auth.refresh(s.refresh_token);
    await saveSession(fresh);
    return fresh;
  } catch { await saveSession(null); return null; }
}

/** Fetch from the Stockifyy data API as the signed-in user. */
export function upstream(path: string, s: Session, init: RequestInit = {}) {
  const cookie = `sb-${PROJECT_REF}-auth-token=base64-${Buffer.from(JSON.stringify({ ...s, token_type: "bearer" })).toString("base64url")}`;
  return fetch(`${API_URL}/api/${path}`, { ...init, headers: { ...init.headers, cookie }, cache: "no-store", signal: AbortSignal.timeout(25000) });
}
