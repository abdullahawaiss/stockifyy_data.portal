"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, Star, Search, BarChart2, Users, FileText, ArrowLeftRight, Newspaper, Bell, TrendingUp, TrendingDown, Building2, Scale, Coins, Layers, Calendar, BadgeDollarSign, ShieldCheck, ScrollText, MapPin, Globe } from "lucide-react";
import { useApi, Logo, Loading } from "@/components/ui";
import { compact, num, sector, isShariah, type Quote } from "@/lib/market";
import { Peers, Compare, Financials, Fundamentals, Shareholders, Insider, StockNews, Announcements, findField, type Statement, type Ann } from "./tabs";

export type Overview = { symbol: string; name: string; price: number; open: number; high: number; low: number; change: number; changePct: number; volume: number; high52: number; low52: number; lastDayVol: number; sector: string; bidPrice: number; askPrice: number; sharesOut: number; freeFloat: number; marketCap: number; freeFloatPct: number; listedIn: string[] };
type Profile = { profile?: { description?: string; website?: string; address?: string; auditor?: string; registrar?: string }; overview?: { people?: { name: string; position: string }[]; employees?: number; year_end?: string; par_value?: number; associated?: string[]; sector_name?: string } };

const TABS = [["Overview", BarChart2], ["Sector Peers", Users], ["Compare Sector", BarChart2], ["Financials", FileText], ["Fundamentals", BarChart2], ["Shareholders", Users], ["Insider Trades", ArrowLeftRight], ["News", Newspaper], ["Announcements", Bell]] as const;
type Tab = (typeof TABS)[number][0];
const initials = (n: string) => n.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

function Range({ label, lo, hi, v }: { label: string; lo: number; hi: number; v: number }) {
  const p = hi > lo ? Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100)) : 50;
  return (
    <div>
      <div className="flex justify-between text-[13px]"><b>{label}</b><span className="sec text-[11px]">{p.toFixed(0)}% of range</span></div>
      <div className="relative mt-2 h-1.5 rounded-full" style={{ background: "linear-gradient(90deg,#fca5a5,#e5e7eb,#86efac)" }}>
        <span className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white" style={{ left: `${p}%`, background: "var(--brand)", boxShadow: "0 0 0 2px rgba(254,165,0,.3)" }} />
      </div>
      <div className="mt-2 flex justify-between text-[11px]"><span>{num(lo)}</span><span>{num(hi)}</span></div>
    </div>
  );
}

function StockSearch() {
  const router = useRouter();
  const quotes = useApi<{ quotes: Quote[] }>("/api/market/quotes", 0).data?.quotes ?? [];
  const [q, setQ] = useState("");
  const Q = q.trim().toUpperCase();
  const rank = (s: string) => (s === Q ? 0 : s.startsWith(Q) ? 1 : 2);
  const hits = Q ? quotes.filter((x) => x.symbol.includes(Q) || x.name.toUpperCase().includes(Q))
    .sort((a, b) => rank(a.symbol) - rank(b.symbol) || a.symbol.length - b.symbol.length).slice(0, 8) : [];
  return (
    <div className="relative mt-5">
      <label className="card relative block"><Search size={15} className="muted absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input className="w-full bg-transparent py-3 pl-10 pr-4 text-sm outline-none" placeholder="Search stock by symbol or name..." value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && hits[0] && router.push(`/stocks/${hits[0].symbol}`)} /></label>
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
  const ov = useApi<{ data: Overview }>(`/api/market/${sym}/overview`, 60_000);
  const o = ov.data?.data;
  const profile = useApi<Profile>(`/api/stock/${sym}/profile`).data;
  const fund = useApi<{ data: Statement }>(`/api/stock/${sym}/statement?type=fundamentals&interval=annual`).data?.data ?? null;
  const anns = useApi<{ announcements: Ann[] }>(tab === "Financials" || tab === "Announcements" ? `/api/stock/${sym}/announcements` : null).data?.announcements ?? null;
  const wl = useApi<{ data: { watchlist_items: { symbol: string }[] }[] }>("/api/watchlist");
  const inWl = !!wl.data?.data.some((w) => w.watchlist_items.some((i) => i.symbol === sym));
  const [busy, setBusy] = useState(false);

  async function toggleWl() {
    setBusy(true);
    await (inWl ? fetch(`/api/watchlist?symbol=${sym}`, { method: "DELETE" })
      : fetch("/api/watchlist", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ symbol: sym, addedPrice: o?.price }) }));
    await wl.reload(); setBusy(false);
  }

  const f = (re: RegExp) => findField(fund, re);
  const people = profile?.overview?.people ?? [];
  const leaders = people.filter((p) => p.position !== "Director"), board = people.filter((p) => p.position === "Director");
  const up = (o?.change ?? 0) >= 0;
  const spread = o ? o.askPrice - o.bidPrice : 0;

  const snapshot = useMemo(() => o ? [
    ["Size & float", Building2, "#3b82f6", [["Market Cap", compact(o.marketCap)], ["Shares Outstanding", compact(o.sharesOut)], ["Free Float Shares", compact(o.freeFloat)], ["Free Float %", `${num(o.freeFloatPct)}%`]]],
    ["Valuation", Scale, "#8b5cf6", [["Price to Earnings", num(f(/price earnings ratio/i))], ["Price to Book", num(f(/price\/book/i))], ["PEG Ratio", "—"], ["Dividend Yield", f(/dividend yield/i) != null ? `${num(f(/dividend yield/i))}%` : "—"]]],
    ["Earnings & activity", Coins, "#10b981", [["Earnings Per Share", num(f(/earnings per share/i))], ["Net Income Margin", f(/net profit margin/i) != null ? `${num(f(/net profit margin/i))}%` : "—"], ["Last Day's Volume", compact(o.lastDayVol)]]],
  ] as const : [], [o, fund]); // eslint-disable-line react-hooks/exhaustive-deps

  if (ov.loading && !o) return <Loading h={400} />;
  if (!o) return <div className="card p-10 text-center"><p className="sec">Stock “{sym}” not found.</p><Link href="/stocks" className="brand mt-2 inline-block">← All Stocks</Link></div>;

  return (
    <>
      <Link href="/stocks" className="sec inline-flex items-center gap-2 text-[15px]"><ArrowLeft size={15} />All Stocks</Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-4"><Logo sym={sym} size={72} />
          <div><h1 className="flex items-center gap-2 text-2xl font-extrabold">{sym}{isShariah({ symbol: sym, indexKeys: o.listedIn }) && <span className="text-base">🕌</span>}</h1><p className="sec font-medium">{o.name}</p><p className="muted text-[13px]">Pakistan Stock Exchange</p></div></div>
        <button onClick={toggleWl} disabled={busy} className={`btn !py-2.5 text-[15px] ${inWl ? "grad" : ""}`}><Star size={15} fill={inWl ? "currentColor" : "none"} />{inWl ? "In Watchlist" : "Add to Watchlist"}</button>
      </div>
      <StockSearch />
      <div className="no-scrollbar mt-5 flex gap-1 overflow-x-auto rounded-xl p-1" style={{ background: "var(--bg-hover)" }}>
        {TABS.map(([t, I]) => <button key={t} onClick={() => setTab(t)} className={`pill flex items-center gap-1.5 ${tab === t ? "on" : ""}`}><I size={13} />{t}</button>)}
      </div>

      <div className="mt-6">
        {tab === "Overview" && <>
          <div className="card grid gap-6 p-4 lg:grid-cols-2">
            <div>
              <p className="label !text-xs">Last Price</p><p className="mt-2 text-5xl font-medium tabular-nums">{num(o.price)}</p>
              <span className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm ${up ? "up" : "down"}`} style={{ background: up ? "rgba(22,163,74,.1)" : "rgba(220,38,38,.1)" }}>
                {up ? <TrendingUp size={14} /> : <TrendingDown size={14} />}{up ? "+" : ""}{num(o.change)} ({up ? "+" : ""}{(o.changePct * 100).toFixed(2)}%)</span>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[["Open", num(o.open)], ["Volume", compact(o.volume)], ["Bid", num(o.bidPrice)], ["Ask", num(o.askPrice)]].map(([l, v]) =>
                  <div key={l} className="rounded-lg border px-3 py-2" style={{ borderColor: "var(--bg-border)", background: "var(--bg-hover)" }}><p className="text-xs font-semibold">{l}</p><p className="mt-1">{v}</p></div>)}
              </div>
            </div>
            <div className="space-y-6 lg:border-l lg:pl-6" style={{ borderColor: "var(--bg-border)" }}>
              <Range label="Today's range" lo={o.low} hi={o.high} v={o.price} /><Range label="52-week range" lo={o.low52} hi={o.high52} v={o.price} />
              <p className="sec text-xs">Bid–ask spread <b className="text-[var(--text-primary)]">{spread.toFixed(2)}</b> · {o.price ? ((spread / o.price) * 100).toFixed(2) : 0}% of price</p>
            </div>
          </div>

          <div className="card mt-4 p-4">
            <p className="label">Company Snapshot</p>
            <div className="mt-4 grid gap-3 lg:grid-cols-3">
              {snapshot.map(([t, I, c, rows]) => (
                <div key={t} className="overflow-hidden rounded-xl border" style={{ borderColor: `${c}55` }}>
                  <div className="flex items-center gap-2 px-4 py-3" style={{ background: `${c}10`, borderBottom: `1px solid ${c}33` }}><span className="rounded-md p-1" style={{ background: `${c}22`, color: c }}><I size={15} /></span><b>{t}</b></div>
                  {rows.map(([l, v]) => <div key={l} className="flex justify-between px-4 py-3 text-sm" style={{ borderBottom: "1px solid var(--bg-border)" }}><span>{l}</span><b className="font-medium">{v}</b></div>)}
                </div>
              ))}
            </div>
          </div>

          <div className="card mt-4 p-4">
            <p className="label">About the Company</p>
            {!profile ? <Loading h={120} /> : <>
              <p className="sec mt-4 leading-relaxed">{profile.profile?.description ?? "No description available."}</p>
              <div className="mt-5 grid overflow-hidden rounded-xl border md:grid-cols-2" style={{ borderColor: "var(--bg-border)" }}>
                {([[Layers, "Sector", sector(o.sector)], [Users, "Employees", profile.overview?.employees?.toLocaleString()], [Calendar, "Financial year end", profile.overview?.year_end],
                  [BadgeDollarSign, "Face value", profile.overview?.par_value ? `Rs. ${profile.overview.par_value}` : null], [ShieldCheck, "Auditor", profile.profile?.auditor], [ScrollText, "Registrar", profile.profile?.registrar],
                  [MapPin, "Head office", profile.profile?.address], [Globe, "Website", profile.profile?.website]] as const).filter(([, , v]) => v).map(([I, l, v]) => (
                  <div key={l} className="flex gap-4 p-4" style={{ borderBottom: "1px solid var(--bg-border)" }}>
                    <span className="brand flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: "rgba(254,165,0,.1)" }}><I size={15} /></span>
                    <div><p className="sec text-xs">{l}</p>{l === "Website" ? <a href={`https://${String(v).replace(/^https?:\/\//, "")}`} target="_blank" rel="noopener noreferrer" className="brand font-semibold">{v}</a> : <p className="font-semibold">{v}</p>}</div>
                  </div>))}
              </div>
              {leaders.length > 0 && <><p className="label mt-6">Leadership</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{leaders.map((p) => (
                  <div key={p.name + p.position} className="flex items-center gap-3 rounded-xl border p-4" style={{ borderColor: "rgba(254,165,0,.35)", background: "rgba(254,165,0,.05)" }}>
                    <span className="grad flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-bold">{initials(p.name)}</span><div><b>{p.name}</b><p className="brand text-xs font-semibold">{p.position}</p></div></div>))}</div></>}
              {board.length > 0 && <><p className="label mt-6">Board of Directors · <span className="sec">{board.length}</span></p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{board.map((p, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-xl border p-3" style={{ borderColor: "var(--bg-border)", background: "var(--bg-hover)" }}>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold" style={{ background: "var(--bg-border)" }}>{initials(p.name)}</span><div><b className="text-sm">{p.name}</b><p className="sec text-xs">Director</p></div></div>))}</div></>}
              {!!profile.overview?.associated?.length && <><p className="label mt-6">Associated Companies</p>
                <div className="mt-3 flex flex-wrap gap-2">{profile.overview.associated.map((a) => <span key={a} className="card flex items-center gap-2 !rounded-full px-3 py-1.5 text-[13px]"><Building2 size={13} className="brand" />{a}</span>)}</div></>}
            </>}
          </div>
        </>}
        {tab === "Sector Peers" && <Peers sym={sym} o={o} fund={fund} />}
        {tab === "Compare Sector" && <Compare sym={sym} sector={o.sector} />}
        {tab === "Financials" && <Financials sym={sym} anns={anns} />}
        {tab === "Fundamentals" && <Fundamentals fund={fund} />}
        {tab === "Shareholders" && <Shareholders sym={sym} />}
        {tab === "Insider Trades" && <Insider sym={sym} />}
        {tab === "News" && <StockNews sym={sym} />}
        {tab === "Announcements" && <Announcements sym={sym} anns={anns} />}
      </div>
    </>
  );
}
