"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Activity, RefreshCw, TrendingUp, TrendingDown, Layers, Minus, BarChart3, ArrowLeft } from "lucide-react";
import { useApi, Loading } from "@/components/ui";
import { Donut } from "@/components/charts";
import { INDICES, SECTORS_LONG, compact, num, type Index, type Quote } from "@/lib/market";

const COLORS = ["#C9962B","#1F3A5F","#2E7D7A","#8A6A3B","#4A6C8C","#B5A07A","#3B4A5A","#6F8F7A","#A35D3D","#7D8C9B","#D4B26A","#28566E","#5B7F95","#9C8462","#46705E","#C27C4E","#2D4458","#88A3B5","#B98E4F","#5E6B78","#A7B8A0","#7A5230","#3F7F9A","#CDBB95","#53616E","#9FB3C8","#8E7356","#4C8A84","#B0B9C2","#6A5A48","#94A7A1"];
const ORDER = ["Commercial Banks","Oil & Gas Exploration Companies","Cement","Fertilizer","Power Generation & Distribution","Oil & Gas Marketing Companies","Technology & Communication","Automobile Assembler","Pharmaceutical","Steel - Alloy","Textile Composite","Chemical","Refinery","Food & Personal Care Products","Engineering","Paper & Board","Insurance","Glass & Ceramics","Cable & Electrical Goods","Sugar & Allied Industries","Transport","Tobacco","Automobile Parts & Accessories","Synthetic & Rayon","Leasing Companies","Modarabas","Real Estate Investment Trust","Woollen","Jute","Vanaspati & Allied Industries","Miscellaneous"];
const cap = (q: Quote) => (q.lastClose > 0 && q.sharesOut > 0 ? q.lastClose * q.sharesOut : q.mc > 0 ? q.mc : q.price * (q.sharesOut || 0));
const rs = (v: number) => (v >= 1e12 ? `Rs ${(v / 1e12).toFixed(2)}T` : `Rs ${(v / 1e9).toFixed(1)}B`);

export default function Indices() {
  const router = useRouter();
  const [idx, setIdx] = useState("KSE100");
  const [pick, setPick] = useState<string | null>(null);
  const indices = useApi<{ indices: Index[] }>("/api/market/indices", 60_000);
  const quotes = useApi<{ quotes: Quote[] }>("/api/market/quotes", 120_000);
  const cur = indices.data?.indices.find((i) => i.key === idx);
  const label = INDICES.find((i) => i.key === idx)!.label;

  const members = useMemo(() => (quotes.data?.quotes ?? []).filter((q) => q.indexKeys?.includes(idx)), [quotes.data, idx]);
  const sectors = useMemo(() => {
    const m = new Map<string, { name: string; cap: number; stocks: Quote[]; pct: number; color: string }>();
    for (const q of members) {
      const name = SECTORS_LONG[q.sector] ?? "Miscellaneous";
      if (!m.has(name)) m.set(name, { name, cap: 0, stocks: [], pct: 0, color: "" });
      const s = m.get(name)!; s.cap += cap(q); s.stocks.push(q);
    }
    const list = [...m.values()];
    for (const s of list) {
      const w = s.stocks.filter((q) => q.price > 0), caps = w.map(cap), tot = caps.reduce((a, b) => a + b, 0);
      s.pct = tot > 0 ? w.reduce((a, q, i) => a + q.changePct * caps[i], 0) / tot : 0;
      const o = ORDER.indexOf(s.name);
      s.color = COLORS[(o < 0 ? ORDER.length + list.indexOf(s) : o) % COLORS.length];
    }
    return list.sort((a, b) => b.cap - a.cap);
  }, [members]);
  const total = sectors.reduce((a, s) => a + s.cap, 0);
  const picked = sectors.find((s) => s.name === pick);

  const contrib = useMemo(() => {
    const prev = cur ? cur.current - cur.change : 0, mcTot = members.reduce((a, q) => a + (q.mc > 0 ? q.mc : 0), 0);
    const all = members.filter((q) => q.changePct !== 0).map((q) => ({ s: q.symbol, pts: mcTot > 0 && prev > 0 ? ((q.mc > 0 ? q.mc : 0) / mcTot) * prev * q.changePct : q.change }))
      .sort((a, b) => Math.abs(b.pts) - Math.abs(a.pts));
    return { g: all.filter((x) => x.pts >= 0).slice(0, 15), l: all.filter((x) => x.pts < 0).slice(0, 15) };
  }, [members, cur]);

  const gain = members.filter((q) => q.changePct > 0).length, lose = members.filter((q) => q.changePct < 0).length, flat = members.length - gain - lose;
  const vol = members.reduce((a, q) => a + (q.volume || 0), 0);
  const p = (n: number) => (members.length ? Math.round((n / members.length) * 100) : 0);
  const stats = [
    [TrendingUp, `${label} Change`, cur ? `${cur.change >= 0 ? "+" : ""}${num(cur.change)} pts` : "—", cur && cur.change >= 0 ? "Index up today" : "Index down today", cur && cur.change < 0 ? "r" : "g"],
    [Layers, "Components", members.length, `across ${sectors.length} sectors`, "o"],
    [TrendingUp, "Gainers", gain, `${p(gain)}% of stocks`, "g"], [TrendingDown, "Losers", lose, `${p(lose)}% of stocks`, "r"],
    [Minus, "Unchanged", flat, `${p(flat)}% of stocks`, "m"], [BarChart3, "Volume", compact(vol), "shares traded", "b"],
  ] as const;
  const tint = { g: ["rgba(22,163,74,.12)", "var(--up)"], r: ["rgba(220,38,38,.12)", "var(--down)"], o: ["rgba(254,165,0,.14)", "var(--brand)"], m: ["var(--bg-hover)", "var(--text-muted)"], b: ["rgba(59,130,246,.12)", "#3b82f6"] };

  const max = Math.max(...contrib.g.map((x) => x.pts), ...contrib.l.map((x) => -x.pts), 1);
  const n = Math.max(contrib.g.length, contrib.l.length, 1);
  const slices = picked
    ? picked.stocks.map((q) => ({ key: q.symbol, label: q.symbol, value: cap(q), color: picked.color })).sort((a, b) => b.value - a.value).map((s, i) => ({ ...s, color: `color-mix(in srgb, ${picked.color} ${100 - (i % 6) * 12}%, white)` }))
    : sectors.map((s) => ({ key: s.name, label: s.name, value: s.cap, color: s.color }));
  const listed = picked ? picked.stocks.map((q) => ({ key: q.symbol, name: q.symbol, sub: q.name, w: cap(q) / picked.cap, pct: q.changePct, color: picked.color })).sort((a, b) => b.w - a.w)
    : sectors.slice(0, 8).map((s) => ({ key: s.name, name: s.name, sub: "", w: s.cap / total, pct: s.pct, color: s.color }));

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="flex items-center gap-2 text-xl font-bold"><Activity size={20} className="brand" />Indices</h1><p className="sec text-sm">PSX index breakdown — sector wheel & top contributors</p></div>
        <div className="flex items-center gap-2">
          <div className="card flex overflow-hidden !rounded-lg">{INDICES.map((i) => <button key={i.key} onClick={() => { setIdx(i.key); setPick(null); }} className={`px-2.5 py-1.5 text-[11px] font-semibold ${idx === i.key ? "grad" : "sec"}`}>{i.label}</button>)}</div>
          <button className="btn !py-1.5 text-xs" onClick={() => { indices.reload(); quotes.reload(); }}><RefreshCw size={13} />Refresh</button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map(([I, l, v, s, t]) => (
          <div key={l} className="card flex items-center gap-4 p-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: tint[t][0], color: tint[t][1] }}><I size={18} /></span>
            <div><p className="text-sm font-semibold">{l}</p><p className="text-2xl font-extrabold">{v}</p><p className="text-xs font-semibold" style={{ color: tint[t][1] }}>{s}</p></div>
          </div>
        ))}
      </div>

      {!quotes.data ? <div className="mt-5"><Loading h={400} /></div> : <>
        <div className="card mt-5 p-4">
          <p className="label">{picked ? `${picked.name} — ${label}` : `Sector Allocation — ${label}`}</p>
          <p className="sec text-xs">{picked ? "Companies weighted by market cap · click a company to open it" : "Weighted by market cap · hover or click a sector to explore"}</p>
          <div className="mt-4 grid items-center gap-6 lg:grid-cols-[360px_1fr]">
            <Donut slices={slices} active={null} onPick={(k) => (picked ? router.push(`/stocks/${k}`) : setPick(k))}
              center={<><p className="label !text-[11px]">{picked ? "Sector Cap" : "Market Cap"}</p><p className="text-2xl font-bold">{rs(picked ? picked.cap : total)}</p>
                {!picked && cur && <p className={`text-[11px] font-semibold ${cur.changePct >= 0 ? "up" : "down"}`}>{cur.changePct >= 0 ? "+" : ""}{(cur.changePct * 100).toFixed(2)}% today</p>}
                <p className="sec text-[11px]">{picked ? `${picked.stocks.length} companies` : `${sectors.length} sectors`}</p></>} />
            <div>
              <div className="flex justify-between pb-2 text-[11px] font-bold" style={{ borderBottom: "1px solid var(--bg-border)" }}>
                {picked ? <button onClick={() => setPick(null)} className="brand flex items-center gap-1"><ArrowLeft size={12} />All sectors</button> : <span className="muted">TOP SECTORS BY WEIGHT</span>}<span className="muted">CHG</span></div>
              {listed.map((r) => (
                <button key={r.key} onClick={() => (picked ? router.push(`/stocks/${r.key}`) : setPick(r.key))} className="block w-full py-2.5 text-left">
                  <div className="flex items-center gap-2 text-[13px]"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: r.color }} /><b className="flex-1 truncate">{r.name} {r.sub && <span className="sec font-normal">· {r.sub}</span>}</b>
                    <span className="sec w-14 text-right">{(r.w * 100).toFixed(1)}%</span><span className={`w-16 text-right text-xs font-semibold ${r.pct >= 0 ? "up" : "down"}`}>{r.pct >= 0 ? "+" : ""}{(r.pct * 100).toFixed(2)}%</span></div>
                  <div className="ml-4 mr-16 mt-1.5 h-[3px] rounded" style={{ background: "var(--bg-border)" }}><div className="h-full rounded" style={{ width: `${Math.min(100, r.w * 100 / (listed[0]?.w || 1))}%`, background: r.color }} /></div>
                </button>
              ))}
              {!picked && sectors.length > 8 && <p className="sec mt-2 text-[11px]">+ {sectors.length - 8} other sectors · {((sectors.slice(8).reduce((a, s) => a + s.cap, 0) / total) * 100).toFixed(1)}% · click a slice to see its companies</p>}
            </div>
          </div>
        </div>

        <div className="card mt-5 p-4">
          <p className="label">Top Points Contributors — {label}</p><p className="sec text-xs">Stocks ranked by absolute index point impact</p>
          <div className="overflow-x-auto">
            <svg viewBox={`0 0 ${70 + n * 72} 380`} className="mt-4 w-full min-w-[640px]">
              <line x1={60} x2={70 + n * 72} y1={190} y2={190} stroke="#fea500" strokeWidth={1} />
              <text x={0} y={30} fontSize={10} fill="var(--text-secondary)">+{max.toFixed(2)}</text><text x={0} y={355} fontSize={10} fill="var(--text-secondary)">-{max.toFixed(2)}</text>
              {Array.from({ length: n }).map((_, i) => {
                const g = contrib.g[i], l = contrib.l[i], x = 75 + i * 72;
                return <g key={i}>
                  {g && <g className="cursor-pointer" onClick={() => router.push(`/stocks/${g.s}`)}><rect x={x} y={190 - (g.pts / max) * 160} width={54} height={(g.pts / max) * 160} rx={3} fill="url(#gUp)" />
                    <text x={x + 27} y={170 - (g.pts / max) * 160} fontSize={10} textAnchor="middle" fontWeight={700} fill="var(--up)">+{g.pts.toFixed(2)}</text>
                    <text x={x + 27} y={181 - (g.pts / max) * 160} fontSize={9} textAnchor="middle" fontWeight={700} fill="var(--text-primary)">{g.s}</text></g>}
                  {l && <g className="cursor-pointer" onClick={() => router.push(`/stocks/${l.s}`)}><rect x={x} y={190} width={54} height={(-l.pts / max) * 160} rx={3} fill="url(#gDn)" />
                    <text x={x + 27} y={202 + (-l.pts / max) * 160} fontSize={10} textAnchor="middle" fontWeight={700} fill="var(--down)">{l.pts.toFixed(2)}</text>
                    <text x={x + 27} y={213 + (-l.pts / max) * 160} fontSize={9} textAnchor="middle" fontWeight={700} fill="var(--text-primary)">{l.s}</text></g>}
                </g>;
              })}
              <defs>
                <linearGradient id="gUp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#22c55e" /><stop offset="1" stopColor="#166534" /></linearGradient>
                <linearGradient id="gDn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ef4444" /><stop offset="1" stopColor="#7f1d1d" /></linearGradient>
              </defs>
            </svg>
          </div>
        </div>
      </>}
    </>
  );
}
