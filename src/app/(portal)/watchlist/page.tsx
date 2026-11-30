"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { List, LayoutGrid, BookMarked, Trash2 } from "lucide-react";
import { useApi, Header, SymbolCell, Chg, Loading } from "@/components/ui";
import { compact, num, sector, type Quote } from "@/lib/market";

type WL = { data: { watchlist_items: { id: string; symbol: string; added_price: number }[] }[] };

export default function Watchlist() {
  const wl = useApi<WL>("/api/watchlist");
  const quotes = useApi<{ quotes: Quote[] }>("/api/market/quotes", 60_000).data?.quotes;
  const [mode, setMode] = useState<"list" | "sector">("sector");
  const [busy, setBusy] = useState<string | null>(null);

  const items = useMemo(() => {
    const q = Object.fromEntries((quotes ?? []).map((x) => [x.symbol, x]));
    return (wl.data?.data ?? []).flatMap((w) => w.watchlist_items).map((i) => ({ ...i, q: q[i.symbol] as Quote | undefined }));
  }, [wl.data, quotes]);
  const groups = useMemo(() => {
    const g: Record<string, typeof items> = {};
    for (const i of items) (g[sector(i.q?.sector)] ??= []).push(i);
    return Object.entries(g);
  }, [items]);
  const up = items.filter((i) => (i.q?.change ?? 0) > 0).length, down = items.filter((i) => (i.q?.change ?? 0) < 0).length;

  async function remove(sym: string) {
    setBusy(sym);
    await fetch(`/api/watchlist?symbol=${encodeURIComponent(sym)}`, { method: "DELETE" });
    await wl.reload(); setBusy(null);
  }

  const table = (rows: typeof items) => (
    <div className="overflow-x-auto">
      <table className="tbl">
        <thead><tr>{["Symbol", "Company", "Added Price", "Price", "Change", "% Chg", "Volume", ""].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
        <tbody>{rows.map(({ symbol, added_price, q }) => (
          <tr key={symbol}>
            <td><SymbolCell q={{ symbol, indexKeys: q?.indexKeys }} size={24} /></td>
            <td className="sec">{q?.name}</td><td>{num(added_price)}</td><td>{num(q?.price)}</td>
            <td><Chg v={q?.change ?? 0} /></td><td><Chg v={(q?.changePct ?? 0) * 100} pctVal arrow /></td>
            <td>{compact(q?.volume, 0)}</td>
            <td className="text-right"><button disabled={busy === symbol} onClick={() => remove(symbol)} title="Remove" className="sec hover:text-[var(--down)] disabled:opacity-40"><Trash2 size={14} /></button></td>
          </tr>))}</tbody>
      </table>
    </div>
  );

  return (
    <>
      <Header title="Watchlist" sub="Stocks you are tracking" right={
        <div className="flex items-center gap-2">
          <div className="card flex p-0.5">{([["list", List], ["sector", LayoutGrid]] as const).map(([m, I]) =>
            <button key={m} onClick={() => setMode(m)} className={`rounded-md p-1.5 ${mode === m ? "grad" : "sec"}`}><I size={14} /></button>)}</div>
          <span className="card flex items-center gap-1.5 !rounded-full px-3 py-1 text-xs font-semibold"><BookMarked size={13} className="brand" />{items.length} symbols</span>
        </div>} />
      <div className="mb-5 flex flex-wrap gap-2 text-[13px]">
        {[["Total", items.length, ""], ["Gaining", up, "up"], ["Losing", down, "down"], ["Sectors", groups.length, "brand"]].map(([l, n, c]) =>
          <span key={l} className="card px-3 py-1.5">{l} <span className={`ml-1 text-[11px] ${c}`}>{n}</span></span>)}
      </div>
      {wl.loading && !wl.data ? <Loading /> : !items.length ? (
        <div className="card p-10 text-center"><p className="sec">Your watchlist is empty.</p><Link href="/stocks" className="brand mt-2 inline-block font-semibold">Browse stocks →</Link></div>
      ) : mode === "list" ? <div className="card p-2">{table(items)}</div> : (
        <div className="space-y-4">{groups.map(([name, rows]) => {
          const g = rows.filter((r) => (r.q?.change ?? 0) >= 0).length, l = rows.length - g;
          return (
            <div key={name} className="card px-4 pb-2">
              <div className="flex items-center justify-between py-4" style={{ borderBottom: "1px solid var(--bg-border)" }}>
                <b className="text-[13px]">{name} <span className="muted ml-2 rounded px-1.5 text-[10px]" style={{ background: "var(--bg-hover)" }}>{rows.length}</span></b>
                <span className="text-[10px]">{g > 0 && <span className="up">▲ {g}</span>} {l > 0 && <span className="down">▼ {l}</span>}</span>
              </div>
              {table(rows)}
            </div>);
        })}</div>
      )}
    </>
  );
}
