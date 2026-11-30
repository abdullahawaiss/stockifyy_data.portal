"use client";
import { useMemo, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { useApi, Header, Pager, SymbolCell, SortTh, Loading, Empty } from "@/components/ui";
import { compact, isRight, num, type Quote } from "@/lib/market";

type F = { minPrice: string; maxPrice: string; minEps: string; maxPE: string; minDps: string; onlyXDiv: boolean };
const EMPTY: F = { minPrice: "", maxPrice: "", minEps: "", maxPE: "", minDps: "", onlyXDiv: false };
type K = "price" | "changePct" | "volume" | "eps" | "pe" | "dps";

const Field = ({ label, value, set }: { label: string; value: string; set: (v: string) => void }) => (
  <label><span className="label mb-1.5 block !text-[10px]">{label}</span>
    <input type="number" inputMode="decimal" className="input" placeholder="Any" value={value} onChange={(e) => set(e.target.value)} /></label>
);

export default function Screener() {
  const { data, loading } = useApi<{ quotes: Quote[] }>("/api/market/screener", 300_000);
  const [q, setQ] = useState(""), [f, setF] = useState<F>(EMPTY), [page, setPage] = useState(1), [PER, setPer] = useState(50);
  const [sort, setSort] = useState<{ k: K | ""; asc: boolean }>({ k: "", asc: false });
  const all = data?.quotes ?? [];
  const up = (k: keyof F, v: string | boolean) => { setF({ ...f, [k]: v }); setPage(1); };

  const rows = useMemo(() => {
    const t = q.trim().toUpperCase(), n = (s: string) => parseFloat(s);
    const r = all.filter((e) => {
      if (e.price <= 0 || /\(R\d*\)|\bRight\b/i.test(e.name) || isRight(e.symbol)) return false;
      if (t && !e.symbol.includes(t) && !e.name.toUpperCase().includes(t)) return false;
      if ((f.minPrice && e.price < n(f.minPrice)) || (f.maxPrice && e.price > n(f.maxPrice))) return false;
      if ((f.minEps && e.eps < n(f.minEps)) || (f.minDps && e.dps < n(f.minDps))) return false;
      if (f.maxPE) { const pe = e.eps > 0 ? e.price / e.eps : null; if (pe === null || pe > n(f.maxPE)) return false; }
      return !f.onlyXDiv || e.xd;
    });
    if (!sort.k) return r;
    const v = (e: Quote) => (sort.k === "pe" ? (e.eps > 0 ? e.price / e.eps : -Infinity) : e[sort.k as Exclude<K, "pe">]);
    return [...r].sort((a, b) => (sort.asc ? v(a) - v(b) : v(b) - v(a)));
  }, [all, q, f, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / PER)), pg = Math.min(page, pages);
  const s = sort as { k: K; asc: boolean }, ss = (x: { k: K; asc: boolean }) => { setSort(x); setPage(1); };

  return (
    <>
      <Header title="Stock Screener" sub="Filter PSX stocks by price, technicals, and fundamentals" />
      <label className="card relative block"><Search size={16} className="muted absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input className="w-full bg-transparent py-3 pl-10 pr-4 text-sm outline-none" placeholder="Search by symbol or company name..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></label>

      <div className="card mt-5 p-4">
        <div className="mb-4 flex items-center justify-between"><b className="flex items-center gap-2 text-sm"><SlidersHorizontal size={14} className="brand" />Price & Volume</b>
          <button className="sec text-xs font-semibold" onClick={() => { setF(EMPTY); setQ(""); setPage(1); }}>Reset All</button></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Field label="Min Price" value={f.minPrice} set={(v) => up("minPrice", v)} /><Field label="Max Price" value={f.maxPrice} set={(v) => up("maxPrice", v)} />
        </div>
      </div>
      <div className="card mt-5 p-4">
        <b className="mb-4 flex items-center gap-2 text-sm"><SlidersHorizontal size={14} className="brand" />Fundamentals</b>
        <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Field label="Min EPS" value={f.minEps} set={(v) => up("minEps", v)} /><Field label="Max P/E Ratio" value={f.maxPE} set={(v) => up("maxPE", v)} />
          <Field label="Min DPS (Rs)" value={f.minDps} set={(v) => up("minDps", v)} />
          <label className="sec flex cursor-pointer items-center gap-2 pb-2 text-xs font-medium"><input type="checkbox" className="h-4 w-4 accent-amber-500" checked={f.onlyXDiv} onChange={(e) => up("onlyXDiv", e.target.checked)} />Ex-Dividend Only</label>
        </div>
        <p className="sec mt-3 text-[11px]">P/E = Price ÷ EPS · EPS and DPS sourced from annual fundamentals (Capital Stake)</p>
      </div>
      <p className="sec mt-5 text-xs">{loading && !data ? "Loading…" : `${rows.length} of ${all.length} stocks match`}</p>

      <div className="card mt-3 overflow-hidden">
        {loading && !data ? <Loading /> : (
          <div className="overflow-x-auto px-4 pt-2">
            <table className="tbl">
              <thead><tr><th className="th">Symbol</th><th className="th">Name</th>
                <SortTh k="price" label="Price" sort={s} setSort={ss} /><SortTh k="changePct" label="% Chg" sort={s} setSort={ss} /><SortTh k="volume" label="Volume" sort={s} setSort={ss} />
                <SortTh k="eps" label="EPS" sort={s} setSort={ss} /><SortTh k="pe" label="P/E" sort={s} setSort={ss} /><SortTh k="dps" label="DPS" sort={s} setSort={ss} /></tr></thead>
              <tbody>{rows.slice((pg - 1) * PER, pg * PER).map((e) => (
                <tr key={e.symbol}>
                  <td><SymbolCell q={e} size={30} /></td><td className="sec max-w-[220px] truncate">{e.name}</td><td>{num(e.price)}</td>
                  <td className={e.changePct > 0 ? "up" : e.changePct < 0 ? "down" : ""}>{e.changePct >= 0 ? "+" : ""}{(e.changePct * 100).toFixed(2)}%</td>
                  <td>{compact(e.volume)}</td><td>{e.eps ? num(e.eps) : "—"}</td><td>{e.eps > 0 ? (e.price / e.eps).toFixed(1) : "—"}</td>
                  <td className={e.dps > 0 ? "up" : ""}>{e.dps > 0 ? num(e.dps) : "—"}</td>
                </tr>))}</tbody>
            </table>
            {!rows.length && <Empty>No stocks match your filters</Empty>}
          </div>
        )}
        <Pager page={pg} pages={pages} set={setPage} info={<span className="flex items-center gap-2">Page {pg} of {pages} · Rows<select className="input !w-auto !py-0.5 !text-xs" value={PER} onChange={(e) => { setPer(+e.target.value); setPage(1); }}>{[25, 50, 100].map((n) => <option key={n}>{n}</option>)}</select></span>} />
      </div>
    </>
  );
}
