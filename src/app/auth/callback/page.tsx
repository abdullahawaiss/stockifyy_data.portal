"use client";
import { useEffect, useState } from "react";

// Google sign-in / email links return here with tokens in the URL hash; the server verifies them.
export default function Callback() {
  const [err, setErr] = useState("");
  useEffect(() => {
    const p = new URLSearchParams(location.hash.slice(1));
    const access_token = p.get("access_token"), refresh_token = p.get("refresh_token");
    history.replaceState(null, "", location.pathname);
    if (!access_token || !refresh_token) { setErr(p.get("error_description") || "Sign-in link is invalid or expired."); return; }
    fetch("/api/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "tokens", access_token, refresh_token }) })
      .then((r) => r.json()).then((r) => (r.ok ? (location.href = "/dashboard") : setErr(r.error)));
  }, []);
  return <div className="flex min-h-screen items-center justify-center p-6 text-center">{err ? <p className="down">{err} <a href="/login" className="brand underline">Back to sign in</a></p> : <p className="sec">Signing you in…</p>}</div>;
}
