"use client";
import { useMemo, useState } from "react";
import { Newspaper, RefreshCw, Search, TrendingUp, Globe } from "lucide-react";
import { useApi, Loading, Empty } from "@/components/ui";
import { NewsCard, type Article } from "@/components/news-card";

export default function News() {
  const [kind, setKind] = useState<"market" | "other">("market");
  const [range, setRange] = useState<"today" | "week" | "all">("today");
  const [q, setQ] = useState("");
  const { data, loading, reload } = useApi<{ data: Article[] }>(`/api/market/${kind === "market" ? "news" : "news-general"}?range=${range}`, 300_000);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data?.data ?? []).filter((a) => !s || a.title.toLowerCase().includes(s) || a.description?.toLowerCase().includes(s));
  }, [data, q]);

  return (
    <>
      <div className="mb-4 mt-4 flex items-start justify-between">
        <div className="flex items-center gap-3"><span className="grad flex h-9 w-9 items-center justify-center rounded-xl"><Newspaper size={18} /></span>
          <div><h1 className="text-lg font-bold">News</h1><p className="sec text-xs">Business, markets & economy</p></div></div>
        <button className="btn !rounded-full !py-1.5 text-xs" onClick={reload}><RefreshCw size={13} />Refresh</button>
      </div>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setKind("market")} className={`btn !rounded-xl text-[13px] ${kind === "market" ? "grad !border-transparent" : ""}`}><TrendingUp size={14} />Market News</button>
        <button onClick={() => setKind("other")} className={`btn !rounded-xl text-[13px] ${kind === "other" ? "grad !border-transparent" : ""}`}><Globe size={14} />Other News <span className="text-[11px] font-normal opacity-80">— Pakistan, politics & society</span></button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 pb-5" style={{ borderBottom: "1px solid var(--bg-border)" }}>
        <label className="relative w-full sm:w-80"><Search size={14} className="muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input className="input !rounded-full !py-1.5 !pl-8 text-[13px]" placeholder="Search news..." value={q} onChange={(e) => setQ(e.target.value)} /></label>
        {([["today", "Today"], ["week", "This Week"], ["all", "All Time"]] as const).map(([v, l]) =>
          <button key={v} onClick={() => setRange(v)} className={`pill !rounded-full ${range === v ? "on" : ""}`} style={range === v ? undefined : { background: "var(--bg-card)" }}>{l}</button>)}
        <b className="ml-auto text-xs">{list.length} articles</b>
      </div>
      <div className="mt-6">
        {loading && !data ? <Loading /> : list.length ? <div className="grid gap-3 lg:grid-cols-2">{list.map((a) => <NewsCard key={a.link} a={a} />)}</div> : <Empty>No articles found.</Empty>}
      </div>
    </>
  );
}
