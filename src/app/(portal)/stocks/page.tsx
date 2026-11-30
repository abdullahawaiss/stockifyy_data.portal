"use client";
import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { useApi, Header, Pager, SymbolCell, Chg, Loading, Empty } from "@/components/ui";
import { INDICES, SECTORS, compact, isRight, num } from "@/lib/market";

type Stock = { symbol: string; name: string; sector: string; listed_in: string[]; price: number; change: number; change_percent: number; volume: number; high52: number; low52: number; ucap: number };

export default function Stocks() {
  const { data, loading } = useApi<{ stocks: Stock[] }>("/api/market/stocks", 120_000);
  const [index, setIndex] = useState(""), [ind, setInd] = useState(""), [q, setQ] = useState(""), [page, setPage] = useState(1);
  const all = data?.stocks ?? [];

  const industries = useMemo(() => [...new Set(all.map((s) => s.sector).filter(Boolean))]
    .sort((a, b) => (SECTORS[a] ? 0 : 1) - (SECTORS[b] ? 0 : 1) || (SECTORS[a] ?? a).localeCompare(SECTORS[b] ?? b)), [all]);

  const rows = useMemo(() => {
    let r = all;
    if (!index && !ind && !q.trim()) r = r.filter((s) => !isRight(s.symbol));
    if (index) r = r.filter((s) => s.listed_in?.includes(index));
    if (ind) r = r.filter((s) => s.sector === ind);
    const t = q.trim().toUpperCase();
    if (t) r = r.filter((s) => s.symbol.includes(t) || s.name.toUpperCase().includes(t));
    return [...r].sort((a, b) => a.symbol.localeCompare(b.symbol));
  }, [all, index, ind, q]);
  const pages = Math.max(1, Math.ceil(rows.length / 50)), pg = Math.min(page, pages);
  const set = (fn: () => void) => { fn(); setPage(1); };

  return (
    <>
      <Header title="PSX Securities" sub="All listed securities on the Pakistan Stock Exchange" />
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-end gap-3 p-4">
          <label className="w-full sm:w-36"><span className="label mb-1.5 block !text-[10px]">Index</span>
            <select className="input" value={index} onChange={(e) => set(() => setIndex(e.target.value))}>
              <option value="">All Indices</option>{INDICES.map((i) => <option key={i.key} value={i.key}>{i.label}</option>)}
            </select></label>
          <label className="w-full sm:w-48"><span className="label mb-1.5 block !text-[10px]">Industry</span>
            <select className="input" value={ind} onChange={(e) => set(() => setInd(e.target.value))}>
              <option value="">All Industries</option>{industries.map((s) => <option key={s} value={s}>{SECTORS[s] ?? s}</option>)}
            </select></label>
          <label className="min-w-0 flex-1"><span className="label mb-1.5 block !text-[10px]">Search</span>
            <span className="relative block"><Search size={14} className="muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input className="input !pl-8" placeholder="Symbol or name..." value={q} onChange={(e) => set(() => setQ(e.target.value))} /></span></label>
          <button className="btn" disabled={!index && !ind && !q} onClick={() => set(() => { setIndex(""); setInd(""); setQ(""); })}><X size={14} />Clear</button>
        </div>
        <p className="sec px-4 text-[11px] font-medium">Showing {rows.length ? (pg - 1) * 50 + 1 : 0}–{Math.min(pg * 50, rows.length)} of {rows.length} securities</p>
        {loading && !data ? <Loading /> : (
          <div className="overflow-x-auto px-4">
            <table className="tbl">
              <thead><tr>{["Symbol", "Company", "Price", "Change", "% Chg", "Volume", "52W High", "52W Low", "Upper Cap"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
              <tbody>
                {rows.slice((pg - 1) * 50, pg * 50).map((s) => (
                  <tr key={s.symbol}>
                    <td><SymbolCell q={{ symbol: s.symbol, indexKeys: s.listed_in }} size={32} /></td>
                    <td className="sec max-w-[260px] truncate">{s.name}</td>
                    <td>{num(s.price)}</td><td><Chg v={s.change} /></td><td><Chg v={s.change_percent * 100} pctVal /></td>
                    <td>{compact(s.volume)}</td><td>{num(s.high52)}</td><td>{num(s.low52)}</td><td className="up">{num(s.ucap)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && <Empty>No securities match the selected filters.</Empty>}
          </div>
        )}
        <Pager page={pg} pages={pages} set={setPage} info={`Page ${pg} of ${pages} · ${all.filter((s) => s.price !== null).length} live · refreshes every 2 min`} />
      </div>
    </>
  );
}
