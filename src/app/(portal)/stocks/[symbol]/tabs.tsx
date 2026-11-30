"use client";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { ExternalLink, Eye, Download, Scale, Percent, TrendingUp, Coins, ChevronRight, ChevronDown, ArrowUpRight, ArrowDownRight, Crown, Building, Landmark, Users, X, Search } from "lucide-react";
import { useApi, Logo, Loading, Empty, Tabs } from "@/components/ui";
import { Sparkline } from "@/components/charts";
import { NewsCard, type Article } from "@/components/news-card";
import { compact, fmtDate, isRight, num, type Quote } from "@/lib/market";
import type { Overview } from "./page";

export type Field = { label: string; values: (number | null)[]; is_heading?: boolean; key?: string | null };
export type Statement = { periods: { year: string; period_end: string }[]; fields: Field[] };
export type Ann = { id: string; date: string; title: string; form_type: string; docs?: string[]; images?: string[]; files?: string[] };

export const findField = (s: Statement | null, re: RegExp) => { const v = s?.fields.find((f) => re.test(f.label))?.values[0]; return v == null ? null : v; };
const pdf = (f: string) => `/api/proxy/pdf?file=${encodeURIComponent(f)}`;
const Card = ({ title, children, right }: { title?: string; children: React.ReactNode; right?: React.ReactNode }) => (
  <div className="card p-4">{title && <div className="mb-4 flex items-center justify-between"><p className="label">{title}</p>{right}</div>}{children}</div>
);

// ── Sector Peers ──
type Peer = { symbol: string; name: string; price: number; changePct: number; marketCap: number; eps: number | null; divYield: number | null; roe: number | null; de: number | null; pb: number | null; high52: number; low52: number };
type Row = { symbol: string; self: boolean; price: number; changePct: number; mc: number | null; pos52: number | null; pe: number | null; pb: number | null; divY: number | null; eps: number | null; roe: number | null; de: number | null };
const pos52 = (p: number, h: number, l: number) => (h > 0 && l > 0 && p > 0 && h > l ? ((p - l) / (h - l)) * 100 : null);

function Rank({ label, rows, get, fmt, lowerBetter }: { label: string; rows: Row[]; get: (r: Row) => number | null; fmt: (v: number) => string; lowerBetter?: boolean }) {
  const list = rows.filter((r) => get(r) != null).sort((a, b) => (lowerBetter ? get(a)! - get(b)! : get(b)! - get(a)!));
  const self = list.findIndex((r) => r.self);
  const max = Math.max(...list.map((r) => Math.abs(get(r)!)), 1e-9);
  if (!list.length) return null;
  return (
    <div className="overflow-hidden rounded-xl border" style={{ borderColor: "var(--bg-border)" }}>
      <div className="flex items-center justify-between px-4 py-3"><b className="text-[13px] uppercase">{label} {self >= 0 && <span className="brand ml-1 normal-case">{fmt(get(list[self])!)}</span>}</b>
        {self >= 0 && <span className="brand rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: "rgba(254,165,0,.15)" }}>#{self + 1} / {list.length}</span>}</div>
      <div className="h-[3px]" style={{ background: "var(--bg-border)" }}><div className="h-full" style={{ width: `${self >= 0 ? ((list.length - self) / list.length) * 100 : 0}%`, background: "var(--grad)" }} /></div>
      {list.map((r, i) => (
        <Link key={r.symbol} href={`/stocks/${r.symbol}`} className="relative flex items-center gap-2 px-4 py-1.5 text-[11px]" style={{ borderTop: "1px solid var(--bg-border)", background: r.self ? "rgba(254,165,0,.12)" : undefined, outline: r.self ? "1px solid var(--brand)" : undefined }}>
          <span className="absolute inset-y-0 left-0" style={{ width: `${(Math.abs(get(r)!) / max) * 100}%`, background: r.self ? "rgba(254,165,0,.35)" : "rgba(22,163,74,.1)" }} />
          <span className="relative w-5 text-center font-bold">{i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span><span className="relative"><Logo sym={r.symbol} size={r.self ? 22 : 18} /></span>
          <span className={`relative flex-1 ${r.self ? "text-[13px] font-bold" : ""}`}>{r.symbol}</span><span className={`relative ${r.self ? "text-[13px] font-bold" : ""}`}>{fmt(get(r)!)}</span>
        </Link>))}
    </div>
  );
}

/** Same-sector stocks from live quotes, with metrics filled from the peers endpoint. */
function usePeers(sym: string, sectorCode: string) {
  const api = useApi<{ peers: Peer[] }>(`/api/stock/${sym}/peers`).data?.peers;
  const quotes = useApi<{ quotes: Quote[] }>("/api/market/quotes").data?.quotes;
  return useMemo<Peer[] | undefined>(() => {
    if (!api || !quotes) return undefined;
    const m = Object.fromEntries(api.map((p) => [p.symbol, p]));
    const or = (a: number | null, b: number | null | undefined) => (a != null && a !== 0 ? a : b ?? null);
    const list = quotes.filter((q) => q.sector === sectorCode && q.symbol !== sym && !/\(R\d*\)|\bRight\b/i.test(q.name) && !isRight(q.symbol));
    return list.length ? list.map((q) => ({ symbol: q.symbol, name: q.name, price: q.price, changePct: q.changePct, high52: q.high52, low52: q.low52, marketCap: q.mc,
      eps: or(q.eps || null, m[q.symbol]?.eps), roe: or(q.roe ? q.roe * 100 : null, m[q.symbol]?.roe), pb: or(q.bvps > 0 && q.price > 0 ? q.price / q.bvps : null, m[q.symbol]?.pb),
      divYield: or(q.dps > 0 && q.price > 0 ? (q.dps / q.price) * 100 : null, m[q.symbol]?.divYield), de: m[q.symbol]?.de ?? null })) : api;
  }, [api, quotes, sym, sectorCode]);
}

export function Peers({ sym, o, fund }: { sym: string; o: Overview; fund: Statement | null }) {
  const peers = usePeers(sym, o.sector);
  const rows = useMemo<Row[]>(() => {
    if (!peers) return [];
    const eps = findField(fund, /earnings per share/i);
    return [{ symbol: sym, self: true, price: o.price, changePct: o.changePct, mc: o.marketCap || null, pos52: pos52(o.price, o.high52, o.low52), eps, pe: eps && eps > 0 ? o.price / eps : null,
      divY: findField(fund, /dividend yield/i), roe: findField(fund, /return on equity|roe\b/i), de: findField(fund, /debt.?to.?equity/i), pb: findField(fund, /price.?book/i) },
      ...peers.filter((p) => p.symbol !== sym).map((p) => ({ symbol: p.symbol, self: false, price: p.price, changePct: p.changePct, mc: p.marketCap || null, pos52: pos52(p.price, p.high52, p.low52),
        eps: p.eps, pe: p.eps && p.eps > 0 ? p.price / p.eps : null, divY: p.divYield, roe: p.roe, de: p.de, pb: p.pb }))];
  }, [peers, fund, o, sym]);
  if (!peers) return <Loading h={300} />;
  const me = rows[0], avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const agg = rows.reduce((a, r) => (!r.self && r.eps != null && r.mc && r.price > 0 ? { mc: a.mc + r.mc, p: a.p + (r.mc * r.eps) / r.price, n: a.n + 1 } : a), { mc: 0, p: 0, n: 0 });
  const secPE = agg.n && agg.p > 0 ? agg.mc / agg.p : null;
  const dys = rows.map((r) => r.divY).filter((v): v is number => v != null && v > 0), roes = rows.map((r) => r.roe).filter((v): v is number => v != null), epss = rows.map((r) => r.eps).filter((v): v is number => v != null);
  const cards = [
    ["P / E", Scale, "#3b82f6", me.pe, secPE, true, me.pe != null ? me.pe.toFixed(1) : "—", secPE ? `Sector ${secPE.toFixed(1)} · aggregate of ${agg.n} peers` : "Sector P/E n/a"],
    ["Dividend Yield", Percent, "#8b5cf6", me.divY, avg(dys), false, me.divY != null ? `${me.divY.toFixed(2)}%` : "—", avg(dys) ? `Sector ${avg(dys)!.toFixed(2)}% · ${dys.length} payers` : "Sector n/a"],
    ["ROE", TrendingUp, "#10b981", me.roe, avg(roes), false, me.roe != null ? `${me.roe.toFixed(2)}%` : "—", avg(roes) ? `Sector avg ${avg(roes)!.toFixed(2)}%` : "Sector avg n/a"],
    ["EPS", Coins, "#f59e0b", me.eps, avg(epss), false, me.eps != null ? `Rs ${me.eps.toFixed(2)}` : "—", avg(epss) ? `Sector avg Rs ${avg(epss)!.toFixed(2)}` : "Sector avg n/a"],
  ] as const;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map(([l, I, c, self, secV, lower, val, sub]) => {
          const d = self != null && secV ? ((self - secV) / Math.abs(secV)) * 100 : null, good = d != null && (lower ? d < 0 : d > 0);
          return (
            <div key={l} className="relative overflow-hidden rounded-xl border p-4" style={{ borderColor: `${c}44`, background: `${c}0d` }}>
              <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-xs font-bold uppercase"><span className="rounded-md p-1" style={{ background: `${c}22`, color: c }}><I size={14} /></span>{l}</span>
                {d != null && <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${good ? "up" : "down"}`} style={{ background: good ? "rgba(22,163,74,.12)" : "rgba(220,38,38,.12)" }}>{d >= 0 ? "▲" : "▼"} {Math.abs(d).toFixed(0)}% vs sector</span>}</div>
              <p className="mt-4 text-2xl font-medium">{val}</p><p className="sec text-xs">{sub}</p>
            </div>);
        })}
      </div>
      <Card title="Sector Comparison">
        {([["Price & Market", [["Price", (r: Row) => r.price, (v: number) => `Rs ${v.toFixed(0)}`], ["Chg %", (r: Row) => r.changePct, (v: number) => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(2)}%`],
          ["Mkt Cap", (r: Row) => r.mc, (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(1)}B` : `${(v / 1e6).toFixed(0)}M`)], ["52W Position", (r: Row) => r.pos52, (v: number) => `${v.toFixed(0)}%`]]],
          ["Valuation", [["P / E", (r: Row) => (r.pe != null && r.pe > 0 && r.pe < 500 ? r.pe : null), (v: number) => v.toFixed(1), true], ["P / B", (r: Row) => r.pb, (v: number) => `${v.toFixed(2)}x`, true], ["Div Yield", (r: Row) => r.divY, (v: number) => `${v.toFixed(2)}%`]]],
          ["Profitability", [["EPS", (r: Row) => r.eps, (v: number) => `Rs ${v.toFixed(2)}`], ["ROE", (r: Row) => r.roe, (v: number) => `${v.toFixed(2)}%`]]],
          ["Leverage", [["D / E", (r: Row) => r.de, (v: number) => `${v.toFixed(2)}x`, true]]]] as const).map(([t, list]) => (
          <div key={t} className="mb-6"><p className="label sec mb-3 !text-[11px]">{t}</p>
            <div className="grid gap-4 xl:grid-cols-2">{list.map(([l, g, f, lb]) => <Rank key={l} label={l} rows={rows} get={g} fmt={f} lowerBetter={!!lb} />)}</div></div>
        ))}
      </Card>
    </div>
  );
}

// ── Compare Sector ──
// For these metrics a smaller value is better (cheaper valuation / less debt).
const LOWER_BETTER = /price earnings|price\/book|price to sales|debt/i;
export function Compare({ sym, sector }: { sym: string; sector: string }) {
  const peers = usePeers(sym, sector) ?? [];
  const [picked, setPicked] = useState<string[]>([]), [q, setQ] = useState(""), [metrics, setMetrics] = useState<string[]>([]), [open, setOpen] = useState(false);
  const [result, setResult] = useState<{ syms: string[]; data: (Statement | null)[] } | null>(null), [busy, setBusy] = useState(false);
  const base = useApi<{ data: Statement }>(`/api/stock/${sym}/statement?type=fundamentals&interval=annual`).data?.data;
  const allMetrics = base?.fields.map((f) => f.label) ?? [];
  const DEFAULT = ["Earnings per Share", "Price Earnings Ratio", "Price/Book Ratio", "Dividend Yield (%)", "Net Profit Margin (%)", "Book Value per Share (Rs.)", "Sales", "Profit After Taxation"];
  const hits = peers.filter((p) => p.symbol !== sym && !picked.includes(p.symbol) && (p.symbol + p.name).toLowerCase().includes(q.toLowerCase())).slice(0, 8);

  async function run() {
    setBusy(true);
    const syms = [sym, ...picked];
    const data = await Promise.all(syms.map((s) => fetch(`/api/stock/${s}/statement?type=fundamentals&interval=annual`).then((r) => r.json()).then((j) => j.data as Statement).catch(() => null)));
    setResult({ syms, data }); setBusy(false);
  }
  const shown = metrics.length ? metrics : DEFAULT.filter((m) => allMetrics.includes(m));
  return (
    <div className="space-y-4">
      <Card title="Compare Sector">
        <p className="sec -mt-2 text-xs">{sym} is always included · select up to 3 sector peers to compare</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="grad rounded-lg px-3 py-1.5 text-[13px] font-bold">{sym} <span className="ml-1 text-[9px]">You</span></span>
          {picked.map((p) => <span key={p} className="card flex items-center gap-1.5 !rounded-lg px-3 py-1.5 text-[13px] font-semibold"><Logo sym={p} size={16} />{p}<button onClick={() => setPicked(picked.filter((x) => x !== p))}><X size={12} /></button></span>)}
          <span className="sec text-xs">{3 - picked.length} more slots</span>
        </div>
        {picked.length < 3 && <div className="relative mt-4"><Search size={14} className="muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input className="input !pl-9" placeholder="Search companies in this sector..." value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} />
          {open && hits.length > 0 && <div className="card absolute z-10 mt-1 max-h-64 w-full overflow-y-auto shadow-lg">{hits.map((h) =>
            <button key={h.symbol} onMouseDown={(e) => { e.preventDefault(); setPicked([...picked, h.symbol]); setQ(""); setOpen(false); }} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-[var(--bg-hover)]"><Logo sym={h.symbol} size={22} /><b className="brand text-sm">{h.symbol}</b><span className="sec truncate text-xs">{h.name}</span></button>)}</div>}
        </div>}
        <p className="mt-5 text-sm"><b>Compare by Metrics</b> <span className="sec">(optional · replaces default)</span></p>
        <div className="mt-2 flex flex-wrap gap-1.5">{allMetrics.map((m) => <button key={m} onClick={() => setMetrics(metrics.includes(m) ? metrics.filter((x) => x !== m) : [...metrics, m])}
          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${metrics.includes(m) ? "grad border-transparent" : "sec"}`} style={{ borderColor: metrics.includes(m) ? undefined : "var(--bg-border)" }}>{m}</button>)}</div>
        <button disabled={!picked.length || busy} onClick={run} className="grad mt-5 w-full rounded-xl py-2.5 font-bold disabled:opacity-40">{busy ? "Comparing…" : "Compare Sector"}</button>
      </Card>
      {result && <Card title="Comparison · TTM" right={<span className="sec text-[11px]"><span className="up font-bold">Green</span> = best in group</span>}>
        <div className="overflow-x-auto"><table className="tbl"><thead><tr><th className="th">Metric</th>{result.syms.map((s) => <th key={s} className="th text-right"><span className="inline-flex items-center gap-2"><Logo sym={s} size={18} />{s}</span></th>)}</tr></thead>
          <tbody>{shown.map((m) => { const vals = result.data.map((d) => d?.fields.find((f) => f.label === m)?.values[0] ?? null); const nums = vals.filter((v): v is number => v != null && (!LOWER_BETTER.test(m) || v > 0)); const best = LOWER_BETTER.test(m) ? Math.min(...nums) : Math.max(...nums);
            return <tr key={m}><td className="font-medium">{m}</td>{vals.map((v, i) => <td key={i} className={`text-right ${v === best && vals.length > 1 ? "up font-bold" : ""}`}>{v == null ? "—" : Math.abs(v) >= 1e5 ? compact(v) : num(v)}</td>)}</tr>; })}</tbody></table></div>
      </Card>}
    </div>
  );
}

// ── Financials ──
function StatementTable({ data }: { data: Statement }) {
  const periods = data.periods.slice(0, 6);
  const fmt = (v: number | null | undefined) => (v == null ? "—" : v < 0 ? `(${Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 2 })})` : v.toLocaleString("en-US", { maximumFractionDigits: 2 }));
  return (
    <>
      <p className="sec text-[11px] font-medium">All numbers in thousands (000s) except EPS · Source: Capital Stake</p>
      <div className="mt-2 overflow-x-auto"><table className="tbl"><thead><tr><th className="!text-left">Item</th>{periods.map((p) => <th key={p.year + p.period_end} className="text-right">{p.year === "MRQ" ? "TTM" : p.year}</th>)}</tr></thead>
        <tbody>{data.fields.map((f, i) => { const bold = f.is_heading || /^(total|profit|net (profit|income)|earnings per share)/i.test(f.label);
          return <tr key={i}><td className={`!whitespace-normal ${bold ? "font-bold" : "sec"}`}>{f.label}</td>{periods.map((_, j) => { const v = f.values[j]; return <td key={j} className={`text-right text-xs ${v != null && v < 0 ? "down" : ""} ${bold ? "font-bold" : ""}`}>{fmt(v)}</td>; })}</tr>; })}</tbody></table></div>
    </>
  );
}

export function Financials({ sym, anns }: { sym: string; anns: Ann[] | null }) {
  const [type, setType] = useState<"income" | "balance" | "cashflow">("income"), [interval, setInterval] = useState<"annual" | "quarterly">("annual");
  const { data, loading } = useApi<{ data: Statement }>(`/api/stock/${sym}/statement?type=${type}&interval=${interval}`);
  const reports = (anns ?? []).filter((a) => /transmission of|financial results for year/i.test(a.title)).slice(0, 6);
  return (
    <Card title="Financial Statements">
      <div className="flex flex-wrap justify-between gap-2">
        <Tabs value={type} onChange={setType} items={[{ v: "income", l: "Income" }, { v: "balance", l: "Balance Sheet" }, { v: "cashflow", l: "Cash Flow" }]} />
        <Tabs value={interval} onChange={setInterval} items={[{ v: "annual", l: "Annual" }, { v: "quarterly", l: "Quarterly" }]} />
      </div>
      <div className="mt-4 space-y-2">{reports.map((a) => (
        <div key={a.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-[13px] font-medium" style={{ borderColor: "var(--bg-border)", background: "var(--bg-hover)" }}>{a.title}
          {(a.docs?.[0] ?? a.images?.[0]) && <a href={pdf((a.docs?.[0] ?? a.images?.[0])!)} target="_blank" rel="noopener noreferrer" className="btn shrink-0 !px-2.5 !py-1 text-[11px]"><ExternalLink size={11} />View PDF</a>}</div>))}</div>
      <div className="mt-4">{loading && !data ? <Loading /> : data?.data?.fields?.length ? <StatementTable data={data.data} /> : <Empty>No {type} data available.</Empty>}</div>
    </Card>
  );
}

// ── Fundamentals ──
const GROUPS: [string, RegExp[]][] = [
  ["Earnings", [/^earnings per share/i, /^price earnings/i]], ["Important Ratios", [/^book value/i, /^price\/book/i, /^price to sales/i]],
  ["Profitability", [/gross profit margin/i, /net profit margin/i]], ["Dividends", [/^dividend per share/i, /^dividend yield/i, /cash payout/i]],
  ["Equity Ratios", [/equity to assets/i]], ["Debt", [/debt to equity/i]], ["Liquidity", [/current ratio/i]], ["Financial Health", [/interest cover/i]], ["Other", [/^sales/i, /profit after tax/i]],
];
export function Fundamentals({ fund }: { fund: Statement | null }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!fund) return <Loading h={300} />;
  const isPct = (l: string) => /%|yield|margin/i.test(l), isX = (l: string) => /ratio \(times\)|times/i.test(l);
  const f = (l: string, v: number | null | undefined) => v == null ? "—" : Math.abs(v) >= 1e5 ? compact(v) : isPct(l) ? `${v.toFixed(2)}%` : isX(l) ? `${v.toFixed(2)}x` : v.toFixed(2);
  const used = new Set<string>();
  return (
    <Card title="Financial Ratios & Metrics">
      <div className="grid gap-4 lg:grid-cols-2">
        {GROUPS.map(([g, res]) => {
          const rows = res.map((re) => fund.fields.find((x) => re.test(x.label))).filter((x): x is Field => !!x && !used.has(x.label));
          rows.forEach((r) => used.add(r.label));
          if (!rows.length) return null;
          return (
            <div key={g} className="overflow-hidden rounded-xl border" style={{ borderColor: "var(--bg-border)" }}>
              <div className="flex justify-between px-4 py-3" style={{ background: "var(--bg-hover)" }}><b className="label">{g}</b><span className="sec text-[10px]">Click a row for history</span></div>
              <table className="tbl"><thead><tr><th className="th !text-[10px]">Metric</th><th className="th !text-[10px]">Trend</th><th className="th text-right !text-[10px]">{fund.periods[0]?.year}</th><th className="th text-right !text-[10px]">{fund.periods[1]?.year}</th><th className="th text-right !text-[10px]">Change</th></tr></thead>
                <tbody>{rows.map((r) => { const [a, b] = r.values; const ch = a != null && b ? ((a - b) / Math.abs(b)) * 100 : null; return (
                  <Fragment key={r.label}>
                    <tr className="cursor-pointer" onClick={() => setOpen(open === r.label ? null : r.label)}>
                      <td className="!whitespace-normal font-semibold">{r.label}</td><td><Sparkline values={[...r.values].reverse()} /></td>
                      <td className="text-right">{f(r.label, a)}</td><td className="sec text-right text-xs">{f(r.label, b)}</td>
                      <td className="text-right">{ch == null ? <span className="muted">—</span> : <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${Math.abs(ch) < 0.05 ? "sec" : ch > 0 ? "up" : "down"}`} style={{ background: Math.abs(ch) < 0.05 ? "var(--bg-hover)" : ch > 0 ? "rgba(22,163,74,.12)" : "rgba(220,38,38,.12)" }}>{Math.abs(ch) < 0.05 ? "" : ch > 0 ? "▲ " : "▼ "}{Math.abs(ch) >= 1000 ? "999+" : Math.abs(ch).toFixed(1)}%</span>}</td>
                    </tr>
                    {open === r.label && <tr><td colSpan={5} style={{ background: "var(--bg-hover)" }}><div className="flex flex-wrap gap-4 text-xs">{fund.periods.map((p, i) => <span key={p.year}><span className="sec">{p.year}:</span> <b>{f(r.label, r.values[i])}</b></span>)}</div></td></tr>}
                  </Fragment>); })}</tbody></table>
            </div>);
        })}
      </div>
    </Card>
  );
}

// ── Shareholders ──
const HOLDER_GROUPS = [
  { t: "Government & State", s: "Federal & public sector entities", c: "#3b82f6", k: ["president", "government", "public sector", "federal", "state"] },
  { t: "Corporate & Promoters", s: "Associated companies and strategic holders", c: "#f97316", k: ["associated", "undertaking", "related part", "promoter", "director", "sponsor"] },
  { t: "Institutional", s: "Banks, NBFIs, funds and insurance", c: "#10b981", k: ["bank", "financial institution", "modaraba", "mutual fund", "insurance", "nbfi", "leasing", "investment compan", "investment corporation"] },
  { t: "Foreign", s: "Foreign individuals and companies", c: "#8b5cf6", k: ["foreign"] },
  { t: "Retail & Local", s: "Individuals and local investors", c: "#06b6d4", k: ["individual", "local", "general public"] },
  { t: "Management", s: "Directors, executives and employees", c: "#eab308", k: ["executive", "employee", "staff", "nit ", "nit,"] },
  { t: "Others", s: "Remaining shareholders", c: "#94a3b8", k: ["other", "joint stock"] },
];
const groupOf = (l: string) => HOLDER_GROUPS.find((g) => g.k.some((k) => l.toLowerCase().includes(k)))?.t ?? "Others";
const clean = (l: string) => l.replace(/\s+/g, " ").replace(/[.:]$/, "");

export function Shareholders({ sym }: { sym: string }) {
  const { data, loading } = useApi<{ data: Statement }>(`/api/stock/${sym}/statement?type=shareholders&interval=annual`);
  const [p, setP] = useState(0), [open, setOpen] = useState<string | null>(null);
  const s = data?.data;
  if (loading && !s) return <Loading h={300} />;
  const rows = (s?.fields ?? []).filter((f) => f.values.some((v) => v != null && v > 0));
  if (!s || !rows.length) return <Card><Empty>No shareholding data available.</Empty></Card>;
  const groups = HOLDER_GROUPS.map((g) => { const items = rows.filter((r) => groupOf(r.label) === g.t);
    return { ...g, items, now: items.reduce((a, r) => a + (r.values[p] ?? 0), 0), prev: p + 1 < s.periods.length ? items.reduce((a, r) => a + (r.values[p + 1] ?? 0), 0) : null }; }).filter((g) => g.items.length);
  const total = rows.reduce((a, r) => a + (r.values[p] ?? 0), 0), top = [...rows].sort((a, b) => (b.values[p] ?? 0) - (a.values[p] ?? 0))[0];
  const G = (t: string) => groups.find((g) => g.t === t)?.now ?? 0, pc = (v: number) => `${(v * 100).toFixed(2)}%`;
  const cards = [[Crown, "Largest Holder", pc(top.values[p] ?? 0), clean(top.label), "#f59e0b"], [Building, "Promoters", pc(G("Corporate & Promoters")), "Associated companies & sponsors", "#f97316"],
    [Landmark, "Institutional", pc(G("Institutional") + G("Government & State")), "Banks, funds, DFIs & state", "#10b981"], [Users, "Retail & Foreign", pc(G("Retail & Local") + G("Foreign")), "Individuals & foreign investors", "#06b6d4"]] as const;
  return (
    <Card title="Shareholder Pattern">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5"><span className="sec mr-1 text-[11px] font-semibold">PERIODS</span>{s.periods.map((x, i) => <button key={x.year} onClick={() => setP(i)} className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${i === p ? "grad" : "sec"}`} style={i === p ? undefined : { background: "var(--bg-hover)" }}>{x.year}</button>)}</div>
        <span className="sec rounded-full px-3 py-1 text-[11px]" style={{ background: "var(--bg-hover)" }}>{rows.length} holder groups · Total {pc(total)}</span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">{cards.map(([I, l, v, sub, c]) => (
        <div key={l} className="rounded-xl border p-4" style={{ borderColor: `${c}55`, background: `${c}0f` }}>
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase"><span className="rounded-md p-1" style={{ background: `${c}22`, color: c }}><I size={13} /></span>{l}</p>
          <p className="mt-3 text-xl">{v}</p><p className="sec truncate text-xs">{sub}</p></div>))}</div>
      <div className="mt-4 space-y-3">{groups.sort((a, b) => b.now - a.now).map((g) => { const d = g.prev == null ? null : (g.now - g.prev) * 100; return (
        <div key={g.t} className="overflow-hidden rounded-xl border" style={{ borderColor: "var(--bg-border)", background: `linear-gradient(90deg, ${g.c}10, transparent 60%)` }}>
          <button onClick={() => setOpen(open === g.t ? null : g.t)} className="flex w-full items-center gap-4 p-4 text-left">
            <span className="h-9 w-1 rounded-full" style={{ background: g.c }} />
            <span className="flex-1"><b className="text-[15px]">{g.t}</b><span className="sec block text-xs">{g.s} · {g.items.length} group{g.items.length > 1 ? "s" : ""}</span></span>
            {d != null && <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${Math.abs(d) < 0.005 ? "muted" : d > 0 ? "up" : "down"}`} style={{ background: Math.abs(d) < 0.005 ? undefined : d > 0 ? "rgba(22,163,74,.12)" : "rgba(220,38,38,.12)" }}>{Math.abs(d) < 0.005 ? "– 0.00" : `${d > 0 ? "+" : ""}${d.toFixed(2)}`} pp</span>}
            <span className="text-right"><span className="sec block text-[10px] font-bold">TOTAL STAKE</span><b className="text-lg">{pc(g.now)}</b></span>
            {open === g.t ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
          {open === g.t && <div className="px-6 pb-3">{g.items.map((r) => <div key={r.label} className="flex justify-between py-1.5 text-[13px]" style={{ borderTop: "1px solid var(--bg-border)" }}><span className="sec">{clean(r.label)}</span><b>{pc(r.values[p] ?? 0)}</b></div>)}</div>}
        </div>); })}</div>
      <p className="sec mt-4 text-[11px]">pp = percentage-point change in holding versus the previous period.</p>
    </Card>
  );
}

// ── Insider Trades ──
type Trade = { id: string; date: string; type: string; noticeDate: string; name: string; role: string; price: number; shares: number; market: string };
export function Insider({ sym }: { sym: string }) {
  const { data, loading } = useApi<{ data: Trade[] }>(`/api/stock/${sym}/insider`);
  if (loading && !data) return <Loading h={300} />;
  const t = data?.data ?? [];
  if (!t.length) return <Card><Empty>No insider transactions reported.</Empty></Card>;
  const v = (x: Trade) => x.price * x.shares, buys = t.filter((x) => x.type === "buy"), sells = t.filter((x) => x.type === "sell"), other = t.filter((x) => x.type !== "buy" && x.type !== "sell");
  const sum = (a: Trade[]) => a.reduce((s, x) => s + v(x), 0), net = sum(buys) - sum(sells);
  const cards = [["All Transactions", String(t.length), `${new Set(t.map((x) => x.name)).size} insiders · Net ${net >= 0 ? "+" : ""}${compact(net)} PKR`, "#f59e0b"], ["Insider Buying", `${compact(sum(buys))} PKR`, `${buys.length} buys`, "#10b981"],
    ["Insider Selling", `${compact(sum(sells))} PKR`, `${sells.length} sells`, "#ef4444"], ["Other", String(other.length), `ESOS, gifts & transfers · ${compact(other.reduce((a, x) => a + x.shares, 0))} shares`, "#06b6d4"]];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{cards.map(([l, val, sub, c]) => <div key={l} className="rounded-xl border p-4" style={{ borderColor: `${c}55`, background: `${c}0f` }}><p className="text-[11px] font-bold uppercase">{l}</p><p className="mt-3 text-xl">{val}</p><p className="sec text-xs">{sub}</p></div>)}</div>
      <div className="card overflow-x-auto"><table className="tbl"><thead><tr>{["Date", "Insider", "Type", "Shares", "Price", "Value (PKR)", "Market", "Notice"].map((h, i) => <th key={h} className={`text-[13px] font-semibold ${i >= 3 && i <= 5 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
        <tbody>{t.map((x) => <tr key={x.id}><td className="sec">{fmtDate(x.date)}</td><td><b className="block text-[13px] font-medium">{x.name}</b><span className="sec text-[11px]">{x.role}</span></td>
          <td><span className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-semibold capitalize ${x.type === "buy" ? "up" : x.type === "sell" ? "down" : "sec"}`} style={{ background: x.type === "buy" ? "rgba(22,163,74,.1)" : x.type === "sell" ? "rgba(220,38,38,.1)" : "var(--bg-hover)" }}>{x.type === "buy" ? <ArrowUpRight size={11} /> : x.type === "sell" ? <ArrowDownRight size={11} /> : null}{x.type}</span></td>
          <td className="text-right">{x.shares.toLocaleString()}</td><td className="text-right">{num(x.price)}</td><td className="text-right font-bold">{compact(v(x))}</td><td className="sec">{x.market}</td><td className="sec">{fmtDate(x.noticeDate)}</td></tr>)}</tbody></table></div>
    </div>
  );
}

// ── News ──
export function StockNews({ sym }: { sym: string }) {
  const { data, loading } = useApi<{ data: Article[] }>(`/api/stock/${sym}/news`);
  if (loading && !data) return <Loading h={300} />;
  return data?.data?.length ? <div className="grid gap-3 lg:grid-cols-2">{data.data.map((a) => <NewsCard key={a.link} a={a} />)}</div> : <Card><Empty>No news found.</Empty></Card>;
}

// ── Announcements ──
type Payout = { id: string; date: string; title: string; docs?: string[]; images?: string[]; payouts: { dividend: number; bonus: number; right_issue: number; ex_date: string; book_closure_from: string; book_closure_to: string } };
const category = (a: Ann) => { const f = (a.form_type ?? "").toUpperCase(), t = a.title.toLowerCase();
  if (f.startsWith("FR") || f === "INTDISC001" || f === "DQAV1008") return "results"; if (f.startsWith("BM") || f === "CBSA3272") return "board";
  return /financial result/.test(t) ? "results" : /board meeting|bod meeting/.test(t) ? "board" : "others"; };

export function Announcements({ sym, anns }: { sym: string; anns: Ann[] | null }) {
  const payouts = useApi<{ data: Payout[] }>(`/api/stock/${sym}/payouts`).data?.data ?? [];
  const [cat, setCat] = useState("results");
  if (!anns) return <Loading h={300} />;
  const by = { results: anns.filter((a) => category(a) === "results"), board: anns.filter((a) => category(a) === "board"), others: anns.filter((a) => category(a) === "others") };
  const CATS = [["results", "Financial Results", by.results.length], ["board", "Board Meetings", by.board.length], ["payout", "Payout", payouts.length], ["others", "Others", by.others.length]] as const;
  const list: (Ann | Payout)[] = cat === "payout" ? payouts : by[cat as keyof typeof by];
  return (
    <Card title="Corporate Announcements">
      <div className="no-scrollbar flex gap-6 overflow-x-auto" style={{ borderBottom: "2px solid var(--bg-border)" }}>
        {CATS.map(([k, l, n]) => <button key={k} onClick={() => setCat(k)} className={`-mb-[2px] whitespace-nowrap border-b-2 px-4 pb-2 text-[15px] font-semibold ${cat === k ? "" : "sec border-transparent"}`} style={cat === k ? { borderColor: "var(--brand)" } : undefined}>
          {l} <span className="ml-1 rounded-full px-1.5 text-[10px]" style={{ background: cat === k ? "rgba(254,165,0,.15)" : "var(--bg-hover)", color: cat === k ? "var(--brand)" : undefined }}>{n}</span></button>)}
      </div>
      {!list.length ? <Empty>No announcements in this category.</Empty> : list.map((a) => { const file = a.docs?.[0] ?? a.images?.[0]; const po = cat === "payout" ? (a as Payout).payouts : null; return (
        <div key={a.id} className="flex flex-wrap items-center gap-4 px-1 py-3.5" style={{ borderBottom: "1px solid var(--bg-border)" }}>
          <span className="sec w-24 shrink-0 text-[13px]">{fmtDate(a.date)}</span>
          <div className="min-w-0 flex-1"><p className="font-medium">{a.title}</p>
            {po ? <p className="brand text-[11px] font-semibold">{po.dividend ? `Dividend Rs ${po.dividend}` : ""}{po.bonus ? ` · Bonus ${po.bonus}%` : ""}{po.ex_date ? ` · Ex-date ${fmtDate(po.ex_date)}` : ""}{po.book_closure_from ? ` · Book closure ${fmtDate(po.book_closure_from)} – ${fmtDate(po.book_closure_to)}` : ""}</p>
              : <p className="brand text-[11px] font-semibold">{(a as Ann).form_type}</p>}</div>
          {file && <div className="flex gap-2"><a href={pdf(file)} target="_blank" rel="noopener noreferrer" className="brand inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold" style={{ borderColor: "var(--brand)" }}><Eye size={12} />View</a>
            <a href={pdf(file)} download className="btn !rounded-md !px-2.5 !py-1 text-[11px]"><Download size={12} />Download</a></div>}
        </div>); })}
    </Card>
  );
}
