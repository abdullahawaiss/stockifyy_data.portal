"use client";
import { useMemo, useState } from "react";
import { Search, TrendingUp, TrendingDown } from "lucide-react";
import { useApi, Header, Tabs, SortTh, sortBy, Pager, SymbolCell, Chg, Loading, Empty } from "@/components/ui";
import { ContribChart } from "@/components/charts";
import { useRouter } from "next/navigation";
import { MarketClock } from "@/components/market-clock";
import { INDICES, compact, num, pct, sign, type Index, type Member, type Quote } from "@/lib/market";

const ORDER = ["KSE100", "KSE30", "KMI30", "KMIALLSHR", "ALLSHR"];
type Row = Member & { indexKeys?: string[] };
type K = "symbol" | "name" | "price" | "change" | "changePct" | "volume" | "points" | "ldcp";
const VIEWS = ["Gainers", "Losers", "Active", "All"] as const;

export default function Dashboard() {
  const idx = useApi<{ indices: Index[] }>("/api/market/indices", 30_000).data?.indices ?? [];
  const router = useRouter();
  const keys = useApi<{ quotes: Quote[] }>("/api/market/quotes", 120_000).data?.quotes;
  const [sel, setSel] = useState("KSE100");
  const quotes = useApi<{ members: Member[] }>(`/api/market/members/${sel}`, 60_000);
  const label = INDICES.find((i) => i.key === sel)!.label;
  const [view, setView] = useState<(typeof VIEWS)[number]>("Gainers");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ k: K; asc: boolean }>({ k: "changePct", asc: false });
  const [page, setPage] = useState(1);

  const indices = ORDER.map((k) => idx.find((i) => i.key === k)).filter(Boolean) as Index[];
  const cur = indices.find((i) => i.key === sel);

  const rows = useMemo(() => {
    const ik = Object.fromEntries((keys ?? []).map((k) => [k.symbol, k.indexKeys]));
    let r: Row[] = (quotes.data?.members ?? []).map((m) => ({ ...m, indexKeys: ik[m.symbol] }));
    if (view === "Gainers") r = r.filter((x) => x.changePct > 0);
    if (view === "Losers") r = r.filter((x) => x.changePct < 0);
    const s = q.trim().toLowerCase();
    if (s) r = r.filter((x) => x.symbol.toLowerCase().includes(s) || x.name.toLowerCase().includes(s));
    return sortBy(r, sort.k, sort.asc);
  }, [quotes.data, keys, view, q, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / 10));
  const pg = Math.min(page, pages);

  const pickView = (v: (typeof VIEWS)[number]) => {
    setView(v); setPage(1);
    setSort({ k: v === "Active" ? "volume" : "changePct", asc: v === "Losers" });
  };

  return (
    <>
      <Header title="Market Overview" sub="Pakistan Stock Exchange · Live Data" right={<MarketClock />} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {indices.length ? indices.map((i) => {
          const up = i.change >= 0, on = sel === i.key;
          return (
            <button key={i.key} onClick={() => setSel(i.key)} className="card flex items-center gap-3 p-4 text-left transition hover:shadow"
              style={on ? { borderColor: "var(--brand)", boxShadow: "0 0 0 1px var(--brand)", background: "rgba(254,165,0,.04)" } : undefined}>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${up ? "up" : "down"}`} style={{ background: up ? "rgba(22,163,74,.12)" : "rgba(220,38,38,.12)" }}>
                {up ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{i.label}</span>
                <span className="block text-lg font-bold tabular-nums">{num(i.current)}</span>
                <span className={`block text-[11px] font-semibold ${up ? "up" : "down"}`}>{sign(i.change)} ({pct(i.changePct * 100)})</span>
              </span>
            </button>
          );
        }) : <div className="col-span-full"><Loading h={90} /></div>}
      </div>

      <div className="card mt-4 p-4">
        <div className="mb-2 flex items-start justify-between">
          <div><b>Top Points Contributors — {label}</b><p className="sec text-sm">Stocks moving the index the most today</p></div>
          {cur && <div className="text-right"><b className="text-lg tabular-nums">{num(cur.current)}</b>
            <p className={`text-sm ${cur.change >= 0 ? "up" : "down"}`}>{sign(cur.change)} ({pct(cur.changePct * 100)})</p></div>}
        </div>
        {quotes.data ? <ContribChart items={quotes.data.members.map((m) => ({ s: m.symbol, pts: m.points }))} onPick={(s) => router.push(`/stocks/${s}`)} max={12} /> : <Loading h={300} />}
      </div>

      <div className="card mt-4 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4" style={{ borderBottom: "1px solid var(--bg-border)" }}>
          <Tabs value={view} onChange={pickView} items={VIEWS} />
          <label className="relative w-full sm:w-52">
            <Search size={14} className="muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input className="input !py-1.5 !pl-8 text-[13px]" placeholder={`Search ${label}...`} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          </label>
        </div>
        <p className="sec px-4 pt-3 text-xs">{rows.length} symbols · {label} · p{pg}/{pages}</p>
        {quotes.loading && !quotes.data ? <Loading /> : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr>
                <SortTh k="symbol" label="Symbol" sort={sort} setSort={setSort} />
                <SortTh k="name" label="Company" sort={sort} setSort={setSort} />
                <SortTh k="price" label="Price" sort={sort} setSort={setSort} />
                <SortTh k="change" label="Change" sort={sort} setSort={setSort} />
                <SortTh k="changePct" label="% Chg" sort={sort} setSort={setSort} />
                <SortTh k="volume" label="Volume" sort={sort} setSort={setSort} />
                <SortTh k="points" label="Idx Pts" sort={sort} setSort={setSort} />
                <SortTh k="ldcp" label="LDCP" sort={sort} setSort={setSort} />
              </tr></thead>
              <tbody>
                {rows.slice((pg - 1) * 10, pg * 10).map((x) => (
                  <tr key={x.symbol}>
                    <td><SymbolCell q={x} /></td>
                    <td className="sec max-w-[340px] truncate">{x.name}</td>
                    <td>{num(x.price)}</td>
                    <td><Chg v={x.change} /></td>
                    <td><Chg v={x.changePct * 100} pctVal /></td>
                    <td>{compact(x.volume)}</td>
                    <td><Chg v={x.points} /></td>
                    <td>{num(x.ldcp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && <Empty>No stocks match.</Empty>}
          </div>
        )}
        <Pager page={pg} pages={pages} set={setPage} />
      </div>
    </>
  );
}
