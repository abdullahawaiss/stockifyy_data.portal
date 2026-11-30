import "server-only";
import { cookies } from "next/headers";
import { createHash, createHmac, scryptSync, timingSafeEqual } from "crypto";

// Users come from the PORTAL_USERS environment variable (set in Vercel):
//   PORTAL_USERS="mufeez@gmail.com:12345678, ali@site.com:scrypt$<salt>$<hash>, sara@gmail.com"
// Passwords may be plain or scrypt hashes (create one with: npm run hash-password -- <password>).
// An email with no password can only sign in with Google.
// In local development, a demo user is used when PORTAL_USERS is not set.
const RAW = process.env.PORTAL_USERS || (process.env.NODE_ENV === "production" ? "" : "mufeez@gmail.com:12345678");
const USERS = new Map(RAW.split(/[,\n]/).map((u) => u.trim()).filter((u) => u.includes("@")).map((u) => {
  const i = u.indexOf(":");
  return i < 0 ? [u.toLowerCase(), ""] as const : [u.slice(0, i).trim().toLowerCase(), u.slice(i + 1).trim()] as const;
}));
export const isUser = (email: string) => USERS.has(email.trim().toLowerCase());
export const authConfigured = USERS.size > 0;

// Signing key: AUTH_SECRET if set, otherwise derived from the (secret) user list.
const KEY = createHash("sha256").update(process.env.AUTH_SECRET || "stockifyy:" + RAW).digest();
export const COOKIE = "sfy_session";
const MAX_AGE = 60 * 60 * 24 * 30;

const same = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);
function checkPassword(stored: string, given: string) {
  if (stored.startsWith("scrypt$")) {
    const [, salt, hash] = stored.split("$");
    return same(scryptSync(given, salt, 32), Buffer.from(hash, "hex"));
  }
  return same(createHash("sha256").update(stored).digest(), createHash("sha256").update(given).digest());
}

export type Session = { email: string; exp: number };
export const newSession = (email: string): Session => ({ email: email.trim().toLowerCase(), exp: Math.floor(Date.now() / 1000) + MAX_AGE });
const sign = (data: string) => createHmac("sha256", KEY).update(data).digest("base64url");

export function verifyLogin(email: string, password: string): Session | null {
  const id = email.trim().toLowerCase(), stored = USERS.get(id);
  // Always run a comparison so response time does not reveal which emails exist.
  const ok = checkPassword(stored || "scrypt$00$00", password);
  return ok && stored ? newSession(id) : null;
}

export async function saveSession(s: Session | null) {
  const jar = await cookies();
  if (!s) return jar.delete(COOKIE);
  const body = Buffer.from(JSON.stringify(s)).toString("base64url");
  jar.set(COOKIE, `${body}.${sign(body)}`, { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production", maxAge: MAX_AGE });
}

/** The signed-in user, or null. Rejects tampered, expired or removed accounts. */
export async function getSession(): Promise<Session | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [body, sig] = raw.split(".");
  if (!body || !sig || !same(Buffer.from(sig), Buffer.from(sign(body)))) return null;
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString()) as Session;
    return s.exp > Date.now() / 1000 && USERS.has(s.email) ? s : null;
  } catch { return null; }
}
