import "server-only";

// "Continue with Google" (OpenID Connect, authorization-code flow).
// Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET from Google Cloud Console → Credentials → OAuth client (Web).
// Authorized redirect URI: https://<your-domain>/api/auth/google/callback
const ID = process.env.GOOGLE_CLIENT_ID || "", SECRET = process.env.GOOGLE_CLIENT_SECRET || "";
export const googleEnabled = !!(ID && SECRET);
export const STATE_COOKIE = "sfy_oauth";

export const redirectUri = (origin: string) => `${process.env.APP_URL || origin}/api/auth/google/callback`;

export const authUrl = (origin: string, state: string) => "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
  client_id: ID, redirect_uri: redirectUri(origin), response_type: "code", scope: "openid email", state, prompt: "select_account",
});

/** Exchange the code for Google's ID token and return the verified email, or null. */
export async function emailFromCode(code: string, origin: string): Promise<string | null> {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, cache: "no-store",
    body: new URLSearchParams({ code, client_id: ID, client_secret: SECRET, redirect_uri: redirectUri(origin), grant_type: "authorization_code" }),
  });
  if (!r.ok) return null;
  const { id_token } = await r.json();
  // The token came straight from Google over TLS using our client secret, so its claims can be read directly.
  const c = JSON.parse(Buffer.from(String(id_token).split(".")[1] ?? "", "base64url").toString() || "{}");
  const valid = c.aud === ID && ["accounts.google.com", "https://accounts.google.com"].includes(c.iss) && c.exp > Date.now() / 1000 && c.email_verified === true;
  return valid && typeof c.email === "string" ? c.email.toLowerCase() : null;
}
