"use client";
import Link from "next/link";
import { useState } from "react";
import { Mail, Lock, Eye, EyeOff, User, Activity, LayoutGrid, FileText, Star, ShieldCheck } from "lucide-react";
import { Logo } from "./ui";

// Snapshot of annual fundamentals shown on the sign-in hero (company filings).
const HERO = {
  FFC: { name: "Fauji Fertilizer Company Ltd · Fertilizer", fy: "FY2025", prev: "FY2024", pe: ["9.70x", "11.43x"], pb: ["5.04x", "6.20x"], eps: ["55.78", "+7.9% vs FY2025"], nm: ["16.8%", "17.0%"], dy: ["9.24%", "DPS Rs 50.0"], de: ["0.47x", "FY2025 0.37x"], rev: ["373,537", "432,410", "+15.8%"], np: ["64,731", "73,564", "+13.6%"] },
  LUCK: { name: "Lucky Cement Ltd · Cement", fy: "FY2026", prev: "FY2025", pe: ["12.38x", "14.75x"], pb: ["2.69x", "3.17x"], eps: ["33.54", "+5.4% vs FY2026"], nm: ["34.2%", "34.2%"], dy: ["1.20%", "DPS Rs 5.0"], de: ["0.03x", "FY2026 0.03x"], rev: ["124,512", "136,527", "+9.6%"], np: ["33,092", "46,629", "+40.9%"] },
  MARI: { name: "Mari Energies Ltd · Oil & Gas Exploration", fy: "FY2026", prev: "FY2025", pe: ["8.16x", "9.30x"], pb: ["2.36x", "2.51x"], eps: ["77.62", "+7.0% vs FY2026"], nm: ["46.0%", "45.4%"], dy: ["4.26%", "DPS Rs 27.0"], de: ["0.00x", "Debt-free"], rev: ["177,097", "191,663", "+8.2%"], np: ["65,136", "87,069", "+33.7%"] },
  MEBL: { name: "Meezan Bank Ltd · Commercial Banks", fy: "FY2025", prev: "FY2024", pe: ["10.40x", "8.97x"], pb: ["3.37x", "2.86x"], eps: ["53.35", "+7.7% vs FY2025"], nm: ["20.9%", "21.2%"], dy: ["5.50%", "DPS Rs 30.5"], de: ["—", "N/A for banks"], rev: ["494,297", "420,462", "−14.9%"], np: ["101,508", "89,041", "−12.3%"] },
};
type Sym = keyof typeof HERO;

function Hero() {
  const [s, setS] = useState<Sym>("FFC");
  const h = HERO[s];
  const tile = (l: string, v: string, sub: string, hi = false) => (
    <div className="rounded-lg border px-2.5 py-2" style={{ borderColor: hi ? "rgba(254,165,0,.5)" : "rgba(255,255,255,.1)", background: hi ? "rgba(254,165,0,.06)" : "rgba(255,255,255,.03)" }}>
      <p className="text-[9px] font-semibold tracking-wider text-slate-400">{l}</p>
      <p className="text-sm font-bold text-white">{v}</p>
      <p className={`text-[10px] ${sub.startsWith("+") || sub.startsWith("DPS") ? "text-green-400" : sub.startsWith("−") ? "text-red-400" : "text-slate-400"}`}>{sub}</p>
    </div>
  );
  return (
    <section className="relative hidden flex-col justify-between overflow-hidden bg-[#0b1426] px-10 py-6 text-white lg:flex lg:w-1/2"
      style={{ backgroundImage: "radial-gradient(circle at 70% 90%, rgba(254,165,0,.18), transparent 50%), radial-gradient(circle at 10% 10%, rgba(59,130,246,.15), transparent 40%)" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" alt="Stockifyy" width={120} height={34} />
      <div className="max-w-xl">
        <p className="text-xs text-slate-400">Pakistan Stock Exchange · KSE-100 · KMI-30</p>
        <h2 className="mt-1 text-[28px] font-extrabold">Discover. Decode. <span className="text-[#fea500]">Decide.</span></h2>
        <p className="mt-1.5 text-sm text-slate-400">Everything you need to navigate Pakistan&apos;s stock market. All in one place.</p>
        <div className="mt-4 rounded-2xl border border-white/15 bg-white/[.03] p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3"><Logo sym={s} size={36} />
              <div><p className="font-bold">{s} <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-slate-300">KSE-100</span></p><p className="text-[11px] text-slate-400">{h.name}</p></div></div>
            <div className="text-right text-[11px]"><b>Annual</b><p className="text-slate-400">TTM · {h.fy}</p></div>
          </div>
          <div className="my-3 flex gap-2">
            {(Object.keys(HERO) as Sym[]).map((k) => (
              <button key={k} onClick={() => setS(k)} className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${k === s ? "border-[#fea500] text-[#fea500]" : "border-white/15 text-slate-300"}`}>
                <Logo sym={k} size={16} />{k}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {tile("P/E (TTM)", h.pe[0], `${h.fy} ${h.pe[1]}`, true)}{tile("P/B (TTM)", h.pb[0], `${h.fy} ${h.pb[1]}`, true)}{tile("EPS (TTM)", h.eps[0], h.eps[1])}
            {tile("NET MARGIN", h.nm[0], `${h.fy} ${h.nm[1]}`)}{tile("DIV YIELD", h.dy[0], h.dy[1])}{tile("LT DEBT / EQ", h.de[0], h.de[1])}
          </div>
          <table className="mt-3 w-full overflow-hidden rounded-lg text-[11px]">
            <thead className="text-slate-400"><tr className="bg-white/[.04]"><th className="px-2 py-1.5 text-left">PKR MN</th><th className="p-2 text-right">{h.prev}</th><th className="p-2 text-right text-[#fea500]">{h.fy}</th><th className="p-2 text-right">YOY</th></tr></thead>
            <tbody>{[["Revenue", h.rev], ["Net Profit", h.np]].map(([l, v]) => (
              <tr key={l as string} className="border-t border-white/10"><td className="p-2">{l}</td><td className="p-2 text-right text-slate-400">{v[0]}</td><td className="p-2 text-right font-semibold">{v[1]}</td>
                <td className={`p-2 text-right font-semibold ${String(v[2]).startsWith("+") ? "text-green-400" : "text-red-400"}`}>{v[2]}</td></tr>))}</tbody>
          </table>
          <p className="mt-2 flex justify-between text-[10px] text-slate-500"><span>Annual accounts · PKR Mn</span><span>Source: company filings</span></p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {[[Activity, "Live PSX Market Data", "Prices, indices and movers through the trading day"], [LayoutGrid, "Sector & Index Analytics", "Heatmaps, sector weights and index contributors"],
            [FileText, "Fundamentals & Filings", "Ratios, financial statements and announcements"], [Star, "Watchlists", "Track the companies you follow in one place"]].map(([I, t, d]) => {
            const Icon = I as typeof Activity;
            return <div key={t as string} className="flex gap-3 rounded-xl border border-white/10 bg-white/[.03] p-3"><Icon size={18} className="shrink-0 text-[#fea500]" />
              <div><p className="text-sm font-semibold">{t as string}</p><p className="text-xs text-slate-400">{d as string}</p></div></div>;
          })}
        </div>
      </div>
      <p className="text-[11px] text-slate-500">Market data provided by Capital Stake. For information only — not investment advice.</p>
    </section>
  );
}

type Mode = "login" | "register" | "forgot";
const TEXT = {
  login: { h: "Welcome to Stockifyy's Data Portal", p: "Sign in to continue to your market dashboard.", b: "Sign in" },
  register: { h: "Create your free account", p: "Get live PSX data, watchlists and more.", b: "Create account" },
  forgot: { h: "Reset your password", p: "We'll email you a secure link to set a new password.", b: "Send reset link" },
};

async function post(body: object) {
  const r = await fetch("/api/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return r.json().catch(() => ({ ok: false, error: "Network error" }));
}

export default function AuthPage({ mode }: { mode: Mode }) {
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const t = TEXT[mode];

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const action = mode === "forgot" ? "recover" : mode === "register" ? "signup" : "login";
    const r = await post({ action, ...f });
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: r.error });
    if (mode === "login") {
      const next = new URLSearchParams(location.search).get("next");
      location.href = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
    } else setMsg({ ok: true, text: r.message });
  }
  async function google() { const r = await post({ action: "google" }); if (r.url) location.href = r.url; }

  const field = (k: keyof typeof f, label: string, Icon: typeof Mail, type = "text", ph = "") => (
    <label className="block">
      <span className="mb-1.5 flex justify-between text-sm font-semibold">{label}
        {k === "password" && mode === "login" && <Link href="/forgot-password" className="brand text-[13px]">Forgot password?</Link>}</span>
      <span className="relative block">
        <Icon size={16} className="muted absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input required type={k === "password" && show ? "text" : type} value={f[k]} placeholder={ph} autoComplete={k === "password" ? (mode === "login" ? "current-password" : "new-password") : k}
          minLength={k === "password" && mode === "register" ? 8 : undefined}
          onChange={(e) => setF({ ...f, [k]: e.target.value })} className="input !rounded-xl !py-2.5 !pl-10" />
        {k === "password" && <button type="button" onClick={() => setShow(!show)} className="muted absolute right-3.5 top-1/2 -translate-y-1/2" aria-label="Show password">{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>}
      </span>
    </label>
  );

  return (
    <div className="flex min-h-screen lg:h-screen lg:overflow-hidden">
      <Hero />
      <section className="flex flex-1 flex-col items-center justify-center p-6" style={{ background: "var(--bg-card)" }}>
        <form onSubmit={submit} className="my-auto w-full max-w-[380px] space-y-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="Stockifyy" width={130} height={37} className="lg:hidden" />
          <div><h1 className="text-2xl font-extrabold leading-tight">{t.h}</h1><p className="sec mt-1.5 text-sm">{t.p}</p></div>
          {mode === "register" && field("name", "Full name", User, "text", "Your name")}
          {field("email", "Email address", Mail, "email", "you@example.com")}
          {mode !== "forgot" && field("password", "Password", Lock, "password", "Enter your password")}
          {msg && <p className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? "up" : "down"}`} style={{ background: msg.ok ? "rgba(22,163,74,.08)" : "rgba(220,38,38,.08)" }}>{msg.text}</p>}
          <button disabled={busy} className="grad w-full rounded-xl py-2.5 font-bold shadow-lg disabled:opacity-60">{busy ? "Please wait…" : t.b}</button>
          {mode !== "forgot" && <>
            <div className="muted flex items-center gap-3 text-[11px] font-semibold tracking-wider"><span className="h-px flex-1" style={{ background: "var(--bg-border)" }} />OR CONTINUE WITH<span className="h-px flex-1" style={{ background: "var(--bg-border)" }} /></div>
            <button type="button" onClick={google} className="btn w-full justify-center !rounded-xl !py-2.5 text-sm">
              <svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
              Continue with Google
            </button>
          </>}
          <p className="sec text-center text-sm">
            {mode === "login" ? <>New to Stockifyy? <Link href="/register" className="brand font-semibold">Create a free account</Link></>
              : <>Already have an account? <Link href="/login" className="brand font-semibold">Sign in</Link></>}
          </p>
        </form>
        <p className="muted flex items-center gap-1.5 pt-6 text-xs"><ShieldCheck size={13} />Secure sign-in · Your data is protected and private</p>
      </section>
    </div>
  );
}
