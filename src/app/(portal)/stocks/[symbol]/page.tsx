"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, Star, Search, BarChart2, Users, FileText, Newspaper, Bell, TrendingUp, TrendingDown, Building2, Scale, Coins, Layers, Calendar, BadgeDollarSign, ShieldCheck, ScrollText, MapPin, Globe } from "lucide-react";
import { useApi, Logo, Loading } from "@/components/ui";
import { compact, num, sector, isShariah, type Quote } from "@/lib/market";
import { useWatchlist } from "@/lib/watchlist";
import { Peers, Compare, Financials, Fundamentals, StockNews, Announcements, type Company } from "./tabs";

const TABS = [["Overview", BarChart2], ["Sector Peers", Users], ["Compare Sector", BarChart2], ["Financials", FileText], ["Fundamentals", BarChart2], ["News", Newspaper], ["Announcements", Bell]] as const;
type Tab = (typeof TABS)[number][0];
const initials = (n: string) => n.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const pctTxt = (v: number | null | undefined, d = 2) => (v == null || !isFinite(v) ? "—" : `${(v * 100).toFixed(d)}%`);

function Range({ label, lo, hi, v }: { label: string; lo: number; hi: number; v: number }) {
  const p = hi > lo ? Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100)) : 50;
  return (
    <div>
      <div className="flex justify-between text-[13px]"><b>{label}</b><span className="sec text-[11px]">{hi > lo ? `${p.toFixed(0)}% of range` : "—"}</span></div>
      <div className="relative mt-2 h-1.5 rounded-full" style={{ background: "linear-gradient(90deg,#fca5a5,#e5e7eb,#86efac)" }}>
        <span className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white" style={{ left: `${p}%`, background: "var(--brand)", boxShadow: "0 0 0 2px rgba(254,165,0,.3)" }} />
      </div>
      <div className="mt-2 flex justify-between text-[11px]"><span>{num(lo)}</span><span>{num(hi)}</span></div>
    </div>
  );
}

function StockSearch({ quotes }: { quotes: Quote[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const Q = q.trim().toUpperCase();
  const rank = (s: string) => (s === Q ? 0 : s.startsWith(Q) ? 1 : 2);
  const hits = Q ? quotes.filter((x) => x.symbol.includes(Q) || x.name.toUpperCase().includes(Q)).sort((a, b) => rank(a.symbol) - rank(b.symbol) || a.symbol.length - b.symbol.length).slice(0, 8) : [];
  return (
    <div className="relative mt-5">
      <label className="card relative block"><Search size={15} className="muted absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input className="w-full bg-transparent py-3 pl-10 pr-4 text-sm outline-none" placeholder="Search stock by symbol or name..." value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) { setQ(""); router.push(`/stocks/${hits[0].symbol}`); } }} /></label>
      {hits.length > 0 && (
        <div className="card absolute z-20 mt-1 w-full overflow-hidden shadow-lg">
          {hits.map((h) => <Link key={h.symbol} href={`/stocks/${h.symbol}`} onClick={() => setQ("")} className="flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--bg-hover)]"><Logo sym={h.symbol} size={24} /><b className="brand text-sm">{h.symbol}</b><span className="sec truncate text-sm">{h.name}</span></Link>)}
        </div>
      )}
    </div>
  );
}

export default function StockPage() {
  const sym = String(useParams().symbol).toUpperCase();
  const [tab, setTab] = useState<Tab>("Overview");
  const co = useApi<{ data: Company }>(`/api/stock/${encodeURIComponent(sym)}`, 120_000);
  const c = co.data?.data;
  const quotes = useApi<{ quotes: Quote[] }>("/api/market/quotes", 120_000).data?.quotes ?? [];
  const q = quotes.find((x) => x.symbol === sym);
  const wl = useWatchlist();
  const inWl = wl.has(sym);

  const latest = (rows: { label: string; values: (number | null)[] }[] | undefined, re: RegExp) => rows?.find((r) => re.test(r.label))?.values[0] ?? null;
  const eps = latest(c?.financials.annual?.rows, /^EPS/i), npm = latest(c?.ratios?.rows, /net profit margin/i), peg = latest(c?.ratios?.rows, /^PEG/i);
  const snapshot = useMemo(() => c ? [
    ["Size & float", Building2, "#3b82f6", [["Market Cap", compact(c.marketCap)], ["Shares Outstanding", compact(c.shares)], ["Free Float Shares", compact(c.freeFloat)], ["Free Float %", c.freeFloatPct ? `${num(c.freeFloatPct)}%` : "—"]]],
    ["Valuation", Scale, "#8b5cf6", [["Price to Earnings (TTM)", c.pe ? num(c.pe) : "—"], ["Dividend Yield", q?.divYield ? `${num(q.divYield)}%` : "—"], ["PEG Ratio", peg != null ? num(peg) : "—"], ["Face Value", c.faceValue ? `Rs ${num(c.faceValue)}` : "—"]]],
    ["Earnings & activity", Coins, "#10b981", [["Earnings Per Share", eps != null ? num(eps) : "—"], ["Net Profit Margin", npm != null ? `${num(npm)}%` : "—"], ["1-Year Change", pctTxt(c.change1y)], ["YTD Change", pctTxt(c.ytd)]]],
  ] as const : [], [c, q, eps, npm, peg]);

  if (co.loading && !c) return <Loading h={400} />;
  if (!c) return <div className="card p-10 text-center"><p className="sec">Stock “{sym}” not found.</p><Link href="/stocks" className="brand mt-2 inline-block">← All Stocks</Link></div>;
  const up = c.change >= 0, spread = c.ask && c.bid ? c.ask - c.bid : 0;
  const leaders = c.people;

  return (
    <>
      <Link href="/stocks" className="sec inline-flex items-center gap-2 text-[15px]"><ArrowLeft size={15} />All Stocks</Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-4"><Logo sym={sym} size={72} />
          <div><h1 className="flex items-center gap-2 text-2xl font-extrabold">{sym}{q && isShariah(q) && <span className="text-base">🕌</span>}</h1><p className="sec font-medium">{c.name}</p><p className="muted text-[13px]">Pakistan Stock Exchange{c.asOf ? ` · ${c.asOf.replace(/^\^\s*/, "")}` : ""}</p></div></div>
        <button onClick={() => (inWl ? wl.remove(sym) : wl.add(sym, c.price))} className={`btn !py-2.5 text-[15px] ${inWl ? "grad" : ""}`}><Star size={15} fill={inWl ? "currentColor" : "none"} />{inWl ? "In Watchlist" : "Add to Watchlist"}</button>
      </div>
      <StockSearch quotes={quotes} />
      <div className="no-scrollbar mt-5 flex gap-1 overflow-x-auto rounded-xl p-1" style={{ background: "var(--bg-hover)" }}>
        {TABS.map(([t, I]) => <button key={t} onClick={() => setTab(t)} className={`pill flex items-center gap-1.5 ${tab === t ? "on" : ""}`}><I size={13} />{t}</button>)}
      </div>

      <div className="mt-6">
        {tab === "Overview" && <>
          <div className="card grid gap-6 p-4 lg:grid-cols-2">
            <div>
              <p className="label !text-xs">Last Price</p><p className="mt-2 text-5xl font-medium tabular-nums">{num(c.price)}</p>
              <span className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm ${up ? "up" : "down"}`} style={{ background: up ? "rgba(22,163,74,.1)" : "rgba(220,38,38,.1)" }}>
                {up ? <TrendingUp size={14} /> : <TrendingDown size={14} />}{up ? "+" : ""}{num(c.change)} ({up ? "+" : ""}{(c.changePct * 100).toFixed(2)}%)</span>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[["Open", num(c.open)], ["Volume", compact(c.volume)], ["Bid", num(c.bid)], ["Ask", num(c.ask)]].map(([l, v]) =>
                  <div key={l} className="rounded-lg border px-3 py-2" style={{ borderColor: "var(--bg-border)", background: "var(--bg-hover)" }}><p className="text-xs font-semibold">{l}</p><p className="mt-1">{v}</p></div>)}
              </div>
            </div>
            <div className="space-y-6 lg:border-l lg:pl-6" style={{ borderColor: "var(--bg-border)" }}>
              <Range label="Today's range" lo={c.low} hi={c.high} v={c.price} /><Range label="52-week range" lo={c.low52} hi={c.high52} v={c.price} />
              <p className="sec text-xs">Bid–ask spread <b className="text-[var(--text-primary)]">{spread.toFixed(2)}</b> · {c.price ? ((spread / c.price) * 100).toFixed(2) : 0}% of price{c.ldcp ? <> · LDCP <b className="text-[var(--text-primary)]">{num(c.ldcp)}</b></> : null}{c.circuit ? <> · Circuit {c.circuit}</> : null}</p>
            </div>
          </div>

          <div className="card mt-4 p-4">
            <p className="label">Company Snapshot</p>
            <div className="mt-4 grid gap-3 lg:grid-cols-3">
              {snapshot.map(([t, I, col, rows]) => (
                <div key={t} className="overflow-hidden rounded-xl border" style={{ borderColor: `${col}55` }}>
                  <div className="flex items-center gap-2 px-4 py-3" style={{ background: `${col}10`, borderBottom: `1px solid ${col}33` }}><span className="rounded-md p-1" style={{ background: `${col}22`, color: col }}><I size={15} /></span><b>{t}</b></div>
                  {rows.map(([l, v]) => <div key={l} className="flex justify-between px-4 py-3 text-sm" style={{ borderBottom: "1px solid var(--bg-border)" }}><span>{l}</span><b className="font-medium">{v}</b></div>)}
                </div>
              ))}
            </div>
          </div>

          <div className="card mt-4 p-4">
            <p className="label">About the Company</p>
            <p className="sec mt-4 leading-relaxed">{c.description || "No description available."}</p>
            <div className="mt-5 grid overflow-hidden rounded-xl border md:grid-cols-2" style={{ borderColor: "var(--bg-border)" }}>
              {([[Layers, "Sector", q ? sector(q.sector) : c.sectorName], [Calendar, "Financial year end", c.yearEnd], [BadgeDollarSign, "Face value", c.faceValue ? `Rs. ${c.faceValue}` : ""],
                [ShieldCheck, "Auditor", c.auditor], [ScrollText, "Registrar", c.registrar], [MapPin, "Head office", c.address], [Globe, "Website", c.website]] as const).filter(([, , v]) => v).map(([I, l, v]) => (
                <div key={l} className="flex gap-4 p-4" style={{ borderBottom: "1px solid var(--bg-border)" }}>
                  <span className="brand flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: "rgba(254,165,0,.1)" }}><I size={15} /></span>
                  <div><p className="sec text-xs">{l}</p>{l === "Website" ? <a href={`https://${String(v).replace(/^https?:\/\//, "")}`} target="_blank" rel="noopener noreferrer" className="brand font-semibold">{v}</a> : <p className="font-semibold">{v}</p>}</div>
                </div>))}
            </div>
            {leaders.length > 0 && <><p className="label mt-6">Leadership</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{leaders.map((p) => (
                <div key={p.name + p.position} className="flex items-center gap-3 rounded-xl border p-4" style={{ borderColor: "rgba(254,165,0,.35)", background: "rgba(254,165,0,.05)" }}>
                  <span className="grad flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-bold">{initials(p.name)}</span><div><b>{p.name}</b><p className="brand text-xs font-semibold">{p.position}</p></div></div>))}</div></>}
          </div>
        </>}
        {tab === "Sector Peers" && <Peers sym={sym} quotes={quotes} />}
        {tab === "Compare Sector" && <Compare sym={sym} quotes={quotes} />}
        {tab === "Financials" && <Financials c={c} />}
        {tab === "Fundamentals" && <Fundamentals c={c} />}
        {tab === "News" && <StockNews sym={sym} name={c.name} />}
        {tab === "Announcements" && <Announcements c={c} />}
      </div>
    </>
  );
}
