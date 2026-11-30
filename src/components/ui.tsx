"use client";
import Link from "next/link";
import { useEffect, useState, useCallback, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, ArrowUpDown, ArrowDown, ArrowUp, TrendingUp, TrendingDown } from "lucide-react";
import { logoUrl, isShariah, num, pct, sign, tone } from "@/lib/market";

// Browser-side cache shared by all pages: switching pages shows data instantly,
// identical requests made at the same time are sent only once.
const store = new Map<string, { t: number; data: unknown }>();
const inflight = new Map<string, Promise<unknown>>();
async function getJson(url: string, maxAge: number) {
  const hit = store.get(url);
  if (hit && Date.now() - hit.t < maxAge) return hit.data;
  if (!inflight.has(url)) {
    inflight.set(url, fetch(url).then(async (r) => {
      if (r.status === 401) { location.href = "/login?next=" + encodeURIComponent(location.pathname); throw new Error("401"); }
      if (!r.ok) throw new Error(String(r.status));
      const data = await r.json();
      store.set(url, { t: Date.now(), data });
      return data;
    }).finally(() => inflight.delete(url)));
  }
  return inflight.get(url);
}

/** Fetch JSON from our API (cached), optionally re-polling. */
export function useApi<T>(url: string | null, refreshMs = 0) {
  const [data, setData] = useState<T | null>(() => (url ? (store.get(url)?.data as T) ?? null : null));
  const [loading, setLoading] = useState(!!url && !store.has(url ?? ""));
  const load = useCallback(async (force = false) => {
    if (!url) return;
    try { setData((await getJson(url, force ? 0 : 15_000)) as T); } catch { /* keep last data */ } finally { setLoading(false); }
  }, [url]);
  useEffect(() => {
    if (!url) return;
    const cached = store.get(url);
    setData((cached?.data as T) ?? null); setLoading(!cached);
    load();
    if (!refreshMs) return;
    const id = setInterval(() => load(true), refreshMs);
    return () => clearInterval(id);
  }, [load, refreshMs, url]);
  return { data, loading, reload: () => load(true) };
}

const PALETTE = ["#f59e0b", "#3b82f6", "#10b981", "#8b5cf6", "#ec4899", "#14b8a6", "#ef4444", "#6366f1", "#84cc16", "#f97316"];
export function Logo({ sym, size = 28 }: { sym: string; size?: number }) {
  const [err, setErr] = useState(false);
  const url = logoUrl(sym);
  const c = PALETTE[[...sym].reduce((a, ch) => a + ch.charCodeAt(0), 0) % PALETTE.length];
  return (
    <span className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white"
      style={{ width: size, height: size, border: `1.5px solid ${url && !err ? "#c7d2fe" : c}` }}>
      {url && !err
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={url} alt="" width={size * 0.7} height={size * 0.7} onError={() => setErr(true)} style={{ objectFit: "contain", width: "78%", height: "78%" }} />
        : <span style={{ color: c, fontSize: size * 0.36, fontWeight: 700 }}>{sym.slice(0, 2)}</span>}
    </span>
  );
}

export function SymbolCell({ q, size = 26, bold = true }: { q: { symbol: string; indexKeys?: string[] }; size?: number; bold?: boolean }) {
  return (
    <Link href={`/stocks/${q.symbol}`} className="inline-flex items-center gap-2.5 hover:opacity-80">
      <Logo sym={q.symbol} size={size} />
      <span className={`brand text-[13px] ${bold ? "font-semibold" : ""}`}>{q.symbol}</span>
      {isShariah(q) && <span title="Shariah Compliant (KMI)" className="text-[11px]">🕌</span>}
    </Link>
  );
}

export const Chg = ({ v, pctVal = false, arrow = false, d = 2 }: { v: number; pctVal?: boolean; arrow?: boolean; d?: number }) => (
  <span className={`${tone(v)} inline-flex items-center gap-1`}>
    {arrow && (v >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />)}
    {pctVal ? pct(v, d) : sign(v, d)}
  </span>
);

export function Header({ title, sub, right, icon }: { title: string; sub?: string; right?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold">{icon}{title}</h1>
        {sub && <p className="sec mt-0.5 text-sm">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, items, className = "" }: { value: T; onChange: (v: T) => void; items: readonly (T | { v: T; l: ReactNode })[]; className?: string }) {
  return (
    <div className={`no-scrollbar inline-flex max-w-full gap-1 overflow-x-auto rounded-xl p-1 ${className}`} style={{ background: "var(--bg-hover)" }}>
      {items.map((it) => {
        const v = typeof it === "string" ? it : it.v, l = typeof it === "string" ? it : it.l;
        return <button key={v} onClick={() => onChange(v)} className={`pill ${value === v ? "on" : ""}`}>{l}</button>;
      })}
    </div>
  );
}

export function SortTh<K extends string>({ k, label, sort, setSort, className = "" }: { k: K; label: string; sort: { k: K; asc: boolean }; setSort: (s: { k: K; asc: boolean }) => void; className?: string }) {
  const on = sort.k === k;
  const Icon = on ? (sort.asc ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <th className={`th cursor-pointer select-none ${className}`} style={on ? { color: "var(--brand)" } : undefined}
      onClick={() => setSort({ k, asc: on ? !sort.asc : false })}>
      <span className="inline-flex items-center gap-1">{label}<Icon size={11} className="opacity-60" /></span>
    </th>
  );
}

export function sortBy<T>(rows: T[], k: keyof T, asc: boolean) {
  return [...rows].sort((a, b) => {
    const x = a[k], y = b[k];
    const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
    return asc ? r : -r;
  });
}

export function Pager({ page, pages, set, info }: { page: number; pages: number; set: (p: number) => void; info?: ReactNode }) {
  if (pages <= 1 && !info) return null;
  const list = [...new Set([1, page - 1, page, page + 1, pages])].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3" style={{ borderTop: "1px solid var(--bg-border)" }}>
      <span className="muted text-xs">{info}</span>
      <div className="flex items-center gap-1">
        <button className="btn !px-3 !py-1.5" disabled={page <= 1} onClick={() => set(page - 1)}><ChevronLeft size={14} />Prev</button>
        {list.map((p, i) => (
          <span key={p} className="flex items-center">
            {i > 0 && p - list[i - 1] > 1 && <span className="muted px-1">…</span>}
            <button onClick={() => set(p)} className={`h-7 min-w-7 rounded-md px-2 text-xs font-semibold ${p === page ? "grad" : "sec"}`}>{p}</button>
          </span>
        ))}
        <button className="btn !px-3 !py-1.5" disabled={page >= pages} onClick={() => set(page + 1)}>Next<ChevronRight size={14} /></button>
      </div>
    </div>
  );
}

export const Loading = ({ h = 200 }: { h?: number }) => (
  <div className="card flex items-center justify-center" style={{ height: h }}>
    <div className="h-6 w-6 animate-spin rounded-full border-2 border-t-transparent" style={{ borderColor: "var(--brand)", borderTopColor: "transparent" }} />
  </div>
);

export const Empty = ({ children }: { children: ReactNode }) => <div className="muted py-10 text-center text-sm">{children}</div>;
export { num, pct };
