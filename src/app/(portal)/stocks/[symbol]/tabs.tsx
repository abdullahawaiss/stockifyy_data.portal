"use client";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { ExternalLink, Eye, Download, Scale, Percent, TrendingUp, Coins, X, Search } from "lucide-react";
import { useApi, Logo, Loading, Empty, Tabs } from "@/components/ui";
import { Sparkline } from "@/components/charts";
import { NewsCard, type Article } from "@/components/news-card";
import { compact, isRight, num, type Quote } from "@/lib/market";

// Shape returned by /api/stock/[symbol] (parsed from the PSX company page).
type Table = { periods: string[]; rows: { label: string; values: (number | null)[] }[] };
type Ann = { date: string; title: string; pdf: string | null; image: string | null };
export type Company = {
  symbol: string; name: string; sectorName: string; price: number; change: number; changePct: number; asOf: string;
  open: number; high: number; low: number; volume: number; high52: number; low52: number; ldcp: number; bid: number; ask: number;
  pe: number; change1y: number; ytd: number; circuit: string; description: string; people: { name: string; position: string }[];
  address: string; website: string; registrar: string; auditor: string; yearEnd: string;
  marketCap: number; shares: number; faceValue: number; freeFloat: number; freeFloatPct: number;
  financials: { annual: Table | null; quarterly: Table | null }; ratios: Table | null;
  announcements: { results: Ann[]; board: Ann[]; others: Ann[] };
};

const Card = ({ title, children, right }: { title?: string; children: React.ReactNode; right?: React.ReactNode }) => (
  <div className="card p-4">{title && <div className="mb-4 flex items-center justify-between gap-2"><p className="label">{title}</p>{right}</div>}{children}</div>
);
const peersOf = (sym: string, quotes: Quote[]) => {
  const me = quotes.find((q) => q.symbol === sym);
  return me ? [me, ...quotes.filter((q) => q.sector === me.sector && q.symbol !== sym && !isRight(q.symbol) && q.price > 0)] : [];
};

// ── Sector Peers ──
type Get = (q: Quote) => number | null;
function Rank({ label, rows, self, get, fmt, lowerBetter }: { label: string; rows: Quote[]; self: string; get: Get; fmt: (v: number) => string; lowerBetter?: boolean }) {
  const list = rows.filter((r) => get(r) != null).sort((a, b) => (lowerBetter ? get(a)! - get(b)! : get(b)! - get(a)!));
  const me = list.findIndex((r) => r.symbol === self);
  const max = Math.max(...list.map((r) => Math.abs(get(r)!)), 1e-9);
  if (!list.length) return null;
  return (
    <div className="overflow-hidden rounded-xl border" style={{ borderColor: "var(--bg-border)" }}>
      <div className="flex items-center justify-between px-4 py-3"><b className="text-[13px] uppercase">{label} {me >= 0 && <span className="brand ml-1 normal-case">{fmt(get(list[me])!)}</span>}</b>
        {me >= 0 && <span className="brand rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: "rgba(254,165,0,.15)" }}>#{me + 1} / {list.length}</span>}</div>
      <div className="h-[3px]" style={{ background: "var(--bg-border)" }}><div className="h-full" style={{ width: `${me >= 0 ? ((list.length - me) / list.length) * 100 : 0}%`, background: "var(--grad)" }} /></div>
      {list.map((r, i) => { const on = r.symbol === self; return (
        <Link key={r.symbol} href={`/stocks/${r.symbol}`} className="relative flex items-center gap-2 px-4 py-1.5 text-[11px]" style={{ borderTop: "1px solid var(--bg-border)", background: on ? "rgba(254,165,0,.12)" : undefined, outline: on ? "1px solid var(--brand)" : undefined }}>
          <span className="absolute inset-y-0 left-0" style={{ width: `${(Math.abs(get(r)!) / max) * 100}%`, background: on ? "rgba(254,165,0,.35)" : "rgba(22,163,74,.1)" }} />
          <span className="relative w-5 text-center font-bold">{i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span><span className="relative"><Logo sym={r.symbol} size={on ? 22 : 18} /></span>
          <span className={`relative flex-1 ${on ? "text-[13px] font-bold" : ""}`}>{r.symbol}</span><span className={`relative ${on ? "text-[13px] font-bold" : ""}`}>{fmt(get(r)!)}</span>
        </Link>); })}
    </div>
  );
}

const pe: Get = (q) => (q.pe > 0 && q.pe < 500 ? q.pe : null);
const dy: Get = (q) => (q.divYield > 0 ? q.divYield : null);
const eps: Get = (q) => (q.eps ? q.eps : null);
const chg1y: Get = (q) => q.change1y * 100;

export function Peers({ sym, quotes }: { sym: string; quotes: Quote[] }) {
  const rows = useMemo(() => peersOf(sym, quotes), [sym, quotes]);
  if (!quotes.length) return <Loading h={300} />;
  if (!rows.length) return <Card><Empty>No sector peers found.</Empty></Card>;
  const me = rows[0], others = rows.slice(1);
  const avg = (g: Get) => { const v = others.map(g).filter((x): x is number => x != null); return v.length ? { v: v.reduce((a, b) => a + b, 0) / v.length, n: v.length } : null; };
  const cards = [
    ["P / E", Scale, "#3b82f6", pe(me), avg(pe), true, pe(me) != null ? pe(me)!.toFixed(1) : "—", (a: { v: number; n: number }) => `Sector avg ${a.v.toFixed(1)} · ${a.n} peers`],
    ["Dividend Yield", Percent, "#8b5cf6", dy(me), avg(dy), false, dy(me) != null ? `${dy(me)!.toFixed(2)}%` : "—", (a: { v: number; n: number }) => `Sector ${a.v.toFixed(2)}% · ${a.n} payers`],
    ["1-Year Return", TrendingUp, "#10b981", chg1y(me), avg(chg1y), false, `${chg1y(me)!.toFixed(2)}%`, (a: { v: number; n: number }) => `Sector avg ${a.v.toFixed(2)}%`],
    ["EPS (TTM)", Coins, "#f59e0b", eps(me), avg(eps), false, eps(me) != null ? `Rs ${eps(me)!.toFixed(2)}` : "—", (a: { v: number; n: number }) => `Sector avg Rs ${a.v.toFixed(2)}`],
  ] as const;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map(([l, I, c, self, sec, lower, val, sub]) => {
          const d = self != null && sec && sec.v ? ((self - sec.v) / Math.abs(sec.v)) * 100 : null, good = d != null && (lower ? d < 0 : d > 0);
          return (
            <div key={l} className="rounded-xl border p-4" style={{ borderColor: `${c}44`, background: `${c}0d` }}>
              <div className="flex items-center justify-between gap-1"><span className="flex items-center gap-2 text-xs font-bold uppercase"><span className="rounded-md p-1" style={{ background: `${c}22`, color: c }}><I size={14} /></span>{l}</span>
                {d != null && <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${good ? "up" : "down"}`} style={{ background: good ? "rgba(22,163,74,.12)" : "rgba(220,38,38,.12)" }}>{d >= 0 ? "▲" : "▼"} {Math.abs(d).toFixed(0)}% vs sector</span>}</div>
              <p className="mt-4 text-2xl font-medium">{val}</p><p className="sec text-xs">{sec ? sub(sec) : "Sector n/a"}</p>
            </div>);
        })}
      </div>
      <Card title={`Sector Comparison · ${rows.length} companies`}>
        {([["Price & Market", [["Price", (q: Quote) => q.price, (v: number) => `Rs ${v.toFixed(0)}`], ["Chg %", (q: Quote) => q.changePct * 100, (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`],
          ["Mkt Cap", (q: Quote) => q.mc || null, (v: number) => compact(v)], ["1Y Return", chg1y, (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`]]],
          ["Valuation", [["P / E", pe, (v: number) => v.toFixed(1), true], ["Div Yield", dy, (v: number) => `${v.toFixed(2)}%`]]],
          ["Profitability", [["EPS", eps, (v: number) => `Rs ${v.toFixed(2)}`], ["Volume", (q: Quote) => q.volume || null, (v: number) => compact(v)]]]] as const).map(([t, list]) => (
          <div key={t} className="mb-6"><p className="label sec mb-3 !text-[11px]">{t}</p>
            <div className="grid gap-4 xl:grid-cols-2">{list.map(([l, g, f, lb]) => <Rank key={l} label={l} rows={rows} self={sym} get={g} fmt={f} lowerBetter={!!lb} />)}</div></div>
        ))}
      </Card>
    </div>
  );
}

// ── Compare Sector ──
const METRICS: [string, (q: Quote) => number | null, (v: number) => string, boolean?][] = [
  ["Price (Rs)", (q) => q.price, (v) => num(v), undefined], ["Change today", (q) => q.changePct * 100, (v) => `${v.toFixed(2)}%`],
  ["Market cap", (q) => q.mc || null, (v) => compact(v)], ["P/E (TTM)", pe, (v) => v.toFixed(2), true], ["EPS (TTM)", eps, (v) => num(v)],
  ["Dividend yield", dy, (v) => `${v.toFixed(2)}%`], ["DPS (Rs)", (q) => q.dps || null, (v) => num(v)], ["1-year return", chg1y, (v) => `${v.toFixed(2)}%`],
  ["Free float", (q) => q.freeFloat || null, (v) => compact(v)], ["Volume today", (q) => q.volume || null, (v) => compact(v)], ["30-day avg volume", (q) => q.vol30 || null, (v) => compact(v)],
];
export function Compare({ sym, quotes }: { sym: string; quotes: Quote[] }) {
  const rows = useMemo(() => peersOf(sym, quotes), [sym, quotes]);
  const [picked, setPicked] = useState<string[]>([]), [q, setQ] = useState(""), [open, setOpen] = useState(false), [shown, setShown] = useState<string[] | null>(null);
  const [metrics, setMetrics] = useState<string[]>([]);
  if (!quotes.length) return <Loading h={300} />;
  const hits = rows.slice(1).filter((p) => !picked.includes(p.symbol) && (p.symbol + p.name).toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  const cols = shown ? [sym, ...shown].map((s) => quotes.find((x) => x.symbol === s)!).filter(Boolean) : [];
  const list = METRICS.filter(([m]) => !metrics.length || metrics.includes(m));
  return (
    <div className="space-y-4">
      <Card title="Compare Sector">
        <p className="sec -mt-2 text-xs">{sym} is always included · select up to 3 sector peers to compare</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="grad rounded-lg px-3 py-1.5 text-[13px] font-bold">{sym} <span className="ml-1 text-[9px]">You</span></span>
          {picked.map((p) => <span key={p} className="card flex items-center gap-1.5 !rounded-lg px-3 py-1.5 text-[13px] font-semibold"><Logo sym={p} size={16} />{p}<button onClick={() => setPicked(picked.filter((x) => x !== p))} aria-label={`Remove ${p}`}><X size={12} /></button></span>)}
          <span className="sec text-xs">{3 - picked.length} more slots</span>
        </div>
        {picked.length < 3 && <div className="relative mt-4"><Search size={14} className="muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input className="input !pl-9" placeholder="Search companies in this sector..." value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} />
          {open && hits.length > 0 && <div className="card absolute z-10 mt-1 max-h-64 w-full overflow-y-auto shadow-lg">{hits.map((h) =>
            <button key={h.symbol} onMouseDown={(e) => { e.preventDefault(); setPicked([...picked, h.symbol]); setQ(""); setOpen(false); }} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-[var(--bg-hover)]"><Logo sym={h.symbol} size={22} /><b className="brand text-sm">{h.symbol}</b><span className="sec truncate text-xs">{h.name}</span></button>)}</div>}
        </div>}
        <p className="mt-5 text-sm"><b>Compare by Metrics</b> <span className="sec">(optional · all shown by default)</span></p>
        <div className="mt-2 flex flex-wrap gap-1.5">{METRICS.map(([m]) => <button key={m} onClick={() => setMetrics(metrics.includes(m) ? metrics.filter((x) => x !== m) : [...metrics, m])}
          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${metrics.includes(m) ? "grad border-transparent" : "sec"}`} style={{ borderColor: metrics.includes(m) ? undefined : "var(--bg-border)" }}>{m}</button>)}</div>
        <button disabled={!picked.length} onClick={() => setShown(picked)} className="grad mt-5 w-full rounded-xl py-2.5 font-bold disabled:opacity-40">Compare Sector</button>
      </Card>
      {cols.length > 1 && <Card title="Comparison" right={<span className="sec text-[11px]"><span className="up font-bold">Green</span> = best in group</span>}>
        <div className="overflow-x-auto"><table className="tbl"><thead><tr><th className="th">Metric</th>{cols.map((c) => <th key={c.symbol} className="th text-right"><span className="inline-flex items-center gap-2"><Logo sym={c.symbol} size={18} />{c.symbol}</span></th>)}</tr></thead>
          <tbody>{list.map(([m, g, f, lower]) => { const vals = cols.map(g); const nums = vals.filter((v): v is number => v != null); const best = lower ? Math.min(...nums) : Math.max(...nums);
            return <tr key={m}><td className="font-medium">{m}</td>{vals.map((v, i) => <td key={i} className={`text-right ${v === best && nums.length > 1 ? "up font-bold" : ""}`}>{v == null ? "—" : f(v)}</td>)}</tr>; })}</tbody></table></div>
      </Card>}
    </div>
  );
}

// ── Financials ──
function PdfLinks({ a }: { a: Ann }) {
  return <span className="flex shrink-0 gap-2">
    {a.image && <a href={a.image} target="_blank" rel="noopener noreferrer" className="brand inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold" style={{ borderColor: "var(--brand)" }}><Eye size={12} />View</a>}
    {a.pdf && <a href={a.pdf} target="_blank" rel="noopener noreferrer" className="btn !rounded-md !px-2.5 !py-1 text-[11px]"><Download size={12} />PDF</a>}
  </span>;
}
const fmtN = (v: number | null) => (v == null ? "—" : v < 0 ? `(${Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 2 })})` : v.toLocaleString("en-US", { maximumFractionDigits: 2 }));

export function Financials({ c }: { c: Company }) {
  const [interval, setInterval] = useState<"annual" | "quarterly">("annual");
  const t = c.financials[interval];
  const reports = c.announcements.results.filter((a) => /transmission|financial result/i.test(a.title)).slice(0, 6);
  return (
    <Card title="Financial Statements" right={<Tabs value={interval} onChange={setInterval} items={[{ v: "annual", l: "Annual" }, { v: "quarterly", l: "Quarterly" }]} />}>
      {t?.rows.length ? <>
        <p className="sec text-[11px] font-medium">All numbers in thousands (000s) except EPS · Source: PSX</p>
        <div className="mt-2 overflow-x-auto"><table className="tbl"><thead><tr><th>Item</th>{t.periods.map((p) => <th key={p} className="text-right">{p}</th>)}</tr></thead>
          <tbody>{t.rows.map((r) => <tr key={r.label}><td className="font-semibold">{r.label}</td>{r.values.map((v, i) => <td key={i} className={`text-right ${v != null && v < 0 ? "down" : ""}`}>{fmtN(v)}</td>)}</tr>)}</tbody></table></div>
      </> : <Empty>No {interval} financials published for this company.</Empty>}
      {reports.length > 0 && <><p className="label mt-6 mb-3 !text-[11px]">Financial Reports</p>
        <div className="space-y-2">{reports.map((a, i) => (
          <div key={i} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-[13px] font-medium" style={{ borderColor: "var(--bg-border)", background: "var(--bg-hover)" }}>
            <span><span className="sec mr-3 text-xs">{a.date}</span>{a.title}</span><PdfLinks a={a} /></div>))}</div></>}
    </Card>
  );
}

// ── Fundamentals ──
export function Fundamentals({ c }: { c: Company }) {
  const [open, setOpen] = useState<string | null>(null);
  const a = c.financials.annual, r = c.ratios;
  const row = (t: Table | null, re: RegExp) => { const x = t?.rows.find((y) => re.test(y.label)); return x && t ? { ...x, periods: t.periods } : null; };
  const groups: [string, (ReturnType<typeof row>)[]][] = [
    ["Earnings", [row(a, /^EPS/i), row(r, /EPS Growth/i), row(r, /^PEG/i)]],
    ["Profitability", [row(r, /gross profit margin/i), row(r, /net profit margin/i)]],
    ["Income (Rs 000s)", [row(a, /^Sales/i), row(a, /profit after tax/i)]],
  ];
  if (!a && !r) return <Card><Empty>No fundamentals published for this company.</Empty></Card>;
  const fmt = (l: string, v: number | null) => (v == null ? "—" : Math.abs(v) >= 1e5 ? compact(v) : /%/.test(l) ? `${v.toFixed(2)}%` : v.toFixed(2));
  return (
    <Card title="Financial Ratios & Metrics" right={<span className="sec text-[11px]">P/E (TTM): <b className="text-[var(--text-primary)]">{c.pe ? c.pe.toFixed(2) : "—"}</b></span>}>
      <div className="grid gap-4 lg:grid-cols-2">
        {groups.map(([g, list]) => { const rows = list.filter((x): x is NonNullable<typeof x> => !!x); if (!rows.length) return null; return (
          <div key={g} className="overflow-hidden rounded-xl border" style={{ borderColor: "var(--bg-border)" }}>
            <div className="flex justify-between px-4 py-3" style={{ background: "var(--bg-hover)" }}><b className="label">{g}</b><span className="sec text-[10px]">Click a row for history</span></div>
            <table className="tbl"><thead><tr><th className="th !text-[10px]">Metric</th><th className="th !text-[10px]">Trend</th><th className="th text-right !text-[10px]">{rows[0].periods[0]}</th><th className="th text-right !text-[10px]">{rows[0].periods[1]}</th><th className="th text-right !text-[10px]">Change</th></tr></thead>
              <tbody>{rows.map((x) => { const [v0, v1] = x.values; const ch = v0 != null && v1 ? ((v0 - v1) / Math.abs(v1)) * 100 : null; return (
                <Fragment key={x.label}>
                  <tr className="cursor-pointer" onClick={() => setOpen(open === x.label ? null : x.label)}>
                    <td className="!whitespace-normal font-semibold">{x.label}</td><td><Sparkline values={[...x.values].reverse()} /></td>
                    <td className="text-right">{fmt(x.label, v0)}</td><td className="sec text-right text-xs">{fmt(x.label, v1)}</td>
                    <td className="text-right">{ch == null ? <span className="muted">—</span> : <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ch > 0 ? "up" : "down"}`} style={{ background: ch > 0 ? "rgba(22,163,74,.12)" : "rgba(220,38,38,.12)" }}>{ch > 0 ? "▲ " : "▼ "}{Math.abs(ch) >= 1000 ? "999+" : Math.abs(ch).toFixed(1)}%</span>}</td>
                  </tr>
                  {open === x.label && <tr><td colSpan={5} style={{ background: "var(--bg-hover)" }}><div className="flex flex-wrap gap-4 text-xs">{x.periods.map((p, i) => <span key={p}><span className="sec">{p}:</span> <b>{fmt(x.label, x.values[i])}</b></span>)}</div></td></tr>}
                </Fragment>); })}</tbody></table>
          </div>); })}
      </div>
    </Card>
  );
}

// ── News (headlines that mention the company) ──
export function StockNews({ sym, name }: { sym: string; name: string }) {
  const m = useApi<{ data: Article[] }>("/api/market/news?kind=market&range=all").data?.data;
  const o = useApi<{ data: Article[] }>("/api/market/news?kind=other&range=all").data?.data;
  if (!m || !o) return <Loading h={300} />;
  const key = name.replace(/\b(limited|ltd\.?|company|corporation|pakistan|\(pvt\.?\))\b/gi, "").replace(/\s+/g, " ").trim().toLowerCase();
  const re = new RegExp(`\\b${sym}\\b`, "i");
  const list = [...m, ...o].filter((a, i, all) => all.findIndex((b) => b.link === a.link) === i)
    .filter((a) => re.test(a.title + " " + a.description) || (key.length > 3 && (a.title + " " + a.description).toLowerCase().includes(key)));
  return list.length ? <div className="grid gap-3 lg:grid-cols-2">{list.map((a) => <NewsCard key={a.link} a={a} />)}</div>
    : <Card><Empty>No recent news mentioning {sym}. See the <Link href="/news" className="brand">News</Link> page for all market news.</Empty></Card>;
}

// ── Announcements ──
export function Announcements({ c }: { c: Company }) {
  const [cat, setCat] = useState<"results" | "board" | "others">("results");
  const CATS = [["results", "Financial Results"], ["board", "Board Meetings"], ["others", "Others"]] as const;
  const list = c.announcements[cat];
  return (
    <Card title="Corporate Announcements">
      <div className="no-scrollbar flex gap-6 overflow-x-auto" style={{ borderBottom: "2px solid var(--bg-border)" }}>
        {CATS.map(([k, l]) => <button key={k} onClick={() => setCat(k)} className={`-mb-[2px] whitespace-nowrap border-b-2 px-4 pb-2 text-[15px] font-semibold ${cat === k ? "" : "sec border-transparent"}`} style={cat === k ? { borderColor: "var(--brand)" } : undefined}>
          {l} <span className="ml-1 rounded-full px-1.5 text-[10px]" style={{ background: cat === k ? "rgba(254,165,0,.15)" : "var(--bg-hover)", color: cat === k ? "var(--brand)" : undefined }}>{c.announcements[k].length}</span></button>)}
      </div>
      {!list.length ? <Empty>No announcements in this category.</Empty> : list.map((a, i) => (
        <div key={i} className="flex flex-wrap items-center gap-4 px-1 py-3.5" style={{ borderBottom: "1px solid var(--bg-border)" }}>
          <span className="sec w-28 shrink-0 text-[13px]">{a.date}</span>
          <p className="min-w-0 flex-1 font-medium">{a.title}</p>
          <PdfLinks a={a} />
        </div>))}
      <p className="sec mt-3 flex items-center gap-1 text-[11px]"><ExternalLink size={11} />Documents open on the PSX website.</p>
    </Card>
  );
}
