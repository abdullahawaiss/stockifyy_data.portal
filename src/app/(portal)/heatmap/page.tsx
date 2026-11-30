"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useApi, Logo, Tabs, Loading } from "@/components/ui";
import { squarify, heat } from "@/components/charts";
import { useStatus } from "@/components/market-clock";
import { INDICES, SECTORS_SHORT, SECTORS, type Quote } from "@/lib/market";

const W = 1180, H = 540;
const LEGEND = [["≥+5%", 0.05], ["+2.5%", 0.025], ["+1%", 0.01], ["0%", 0], ["-1%", -0.005], ["-2.5%", -0.015], ["-5%", -0.03], ["≤-5%", -0.06]] as const;

export default function Heatmap() {
  const { data } = useApi<{ quotes: Quote[] }>("/api/market/quotes", 300_000);
  const status = useStatus();
  const [view, setView] = useState<"Combined View" | "Sector View">("Combined View");
  const [idx, setIdx] = useState("KSE100");
  const [perfIdx, setPerfIdx] = useState("KSE100");
  const [open, setOpen] = useState<string | null>(null);
  const [time, setTime] = useState("");
  useEffect(() => setTime(new Date().toLocaleTimeString("en-US", { timeZone: "Asia/Karachi", hour: "numeric", minute: "2-digit" })), [data]);
  const all = useMemo(() => (data?.quotes ?? []).filter((q) => q.price > 0), [data]);
  // Real pixel size of the map, so labels only show when they fit.
  const box = useRef<HTMLDivElement>(null);
  const [px, setPx] = useState({ w: W, h: H });
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setPx({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el); return () => ro.disconnect();
  }, [data]);
  const sx = px.w / W, sy = px.h / H;

  const tiles = useMemo(() => {
    const qs = all.filter((q) => q.indexKeys?.includes(idx) && q.volume > 0);
    const groups = new Map<string, Quote[]>();
    for (const q of qs) { const s = SECTORS_SHORT[q.sector] ?? "Other"; groups.set(s, [...(groups.get(s) ?? []), q]); }
    const secs = [...groups].map(([name, stocks]) => ({ name, stocks, value: stocks.reduce((a, q) => a + q.volume, 0),
      pct: stocks.reduce((a, q) => a + q.changePct * q.volume, 0) / Math.max(1, stocks.reduce((a, q) => a + q.volume, 0)) }));
    return squarify(secs, { x: 0, y: 0, w: W, h: H }).map((s) => ({
      ...s, kids: view === "Sector View" ? [] : squarify(s.stocks.map((q) => ({ q, value: q.volume })), { x: s.x, y: s.y, w: s.w, h: s.h }),
    }));
  }, [all, idx, view]);

  const perf = useMemo(() => {
    const qs = all.filter((q) => (perfIdx === "ALL" || q.indexKeys?.includes(perfIdx)) && q.volume > 0);
    const m = new Map<string, Quote[]>();
    for (const q of qs) { const s = SECTORS[q.sector] ?? "Other"; m.set(s, [...(m.get(s) ?? []), q]); }
    return [...m].filter(([, st]) => st.length >= 2).map(([name, st]) => ({ name, st, pct: st.reduce((a, q) => a + q.changePct, 0) / st.length, up: st.filter((q) => q.changePct > 0).length, dn: st.filter((q) => q.changePct < 0).length }));
  }, [all, perfIdx]);
  const leaders = perf.filter((s) => s.pct >= 0).sort((a, b) => b.pct - a.pct), losers = perf.filter((s) => s.pct < 0).sort((a, b) => a.pct - b.pct);
  const maxAbs = Math.max(...perf.map((s) => Math.abs(s.pct)), 0.0001);
  const pos = (r: { x: number; y: number; w: number; h: number }) => ({ left: `${(r.x / W) * 100}%`, top: `${(r.y / H) * 100}%`, width: `${(r.w / W) * 100}%`, height: `${(r.h / H) * 100}%` });

  const bars = (list: typeof perf, up: boolean) => list.map((s) => (
    <div key={s.name}>
      <button onClick={() => setOpen(open === s.name ? null : s.name)} className="grid w-full grid-cols-[130px_1fr_70px_60px] items-center gap-3 py-1.5 text-right">
        <span><b className="block text-[13px]">{s.name}</b><span className="muted text-[10px]">{s.st.length} stocks</span></span>
        <span className="h-6 rounded-full" style={{ background: "var(--bg-hover)" }}><span className="block h-full rounded-full" style={{ width: `${(Math.abs(s.pct) / maxAbs) * 100}%`, background: up ? "#4ade80" : "#f87171", opacity: 0.5 + (Math.abs(s.pct) / maxAbs) * 0.5 }} /></span>
        <span className={`text-sm font-semibold ${up ? "up" : "down"}`}>{up ? "+" : ""}{(s.pct * 100).toFixed(2)}%</span>
        <span className="text-xs font-semibold"><span className="up">{s.up}▲</span> <span className="down">{s.dn}▼</span></span>
      </button>
      {open === s.name && <div className="mb-2 flex flex-wrap justify-end gap-1.5">{s.st.sort((a, b) => b.changePct - a.changePct).map((q) =>
        <Link key={q.symbol} href={`/stocks/${q.symbol}`} className="rounded px-2 py-1 text-[11px] font-semibold text-white" style={{ background: heat(q.changePct) }}>{q.symbol} {(q.changePct * 100).toFixed(2)}%</Link>)}</div>}
    </div>
  ));

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-xl font-bold">Market Heatmap</h1><p className="sec text-sm">PSX stocks — color shows % change today</p></div>
        <div className="flex items-center gap-3 text-sm"><span className="sec">{time} PKT</span>
          {status && <span className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-bold ${status.isOpen ? "up" : "down"}`} style={{ borderColor: "currentColor" }}><span className="h-2 w-2 rounded-full" style={{ background: "currentColor" }} />{status.label.toUpperCase()}</span>}</div>
      </div>
      <Tabs value={view} onChange={setView} items={["Combined View", "Sector View"]} className="card !p-1" />
      <div className="mt-4 flex flex-wrap gap-2">{INDICES.map((i) => <button key={i.key} onClick={() => setIdx(i.key)} className={`pill card ${idx === i.key ? "on" : ""}`}>{i.label}</button>)}</div>
      <p className="sec mt-3 flex flex-wrap items-center gap-2 text-[11px]">Change %: {LEGEND.map(([l, v]) => <span key={l} className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: heat(v) }} />{l}</span>)}<span className="muted">· Box size = volume</span></p>

      {!data ? <div className="mt-2"><Loading h={540} /></div> : (
        <div ref={box} className="relative mt-2 w-full overflow-hidden rounded-lg" style={{ aspectRatio: `${W}/${H}`, minHeight: 360 }}>
          {tiles.map((s) => (
            <div key={s.name} className="absolute" style={{ ...pos(s), outline: "1.5px solid var(--bg-page)", background: view === "Sector View" ? heat(s.pct) : undefined }}>
              {view === "Sector View" ? (
                <div className="flex h-full flex-col items-center justify-center p-1 text-center text-white"><b className="truncate text-xs">{s.name}</b><span className="text-[10px]">{(s.pct * 100).toFixed(2)}%</span></div>
              ) : null}
            </div>
          ))}
          {tiles.flatMap((s) => s.kids.map(({ q, ...r }) => {
            const w = r.w * sx, h = r.h * sy, big = w > 56 && h > 42;
            return (
              <Link key={q.symbol} href={`/stocks/${q.symbol}`} title={`${q.symbol} · ${q.name} · ${(q.changePct * 100).toFixed(2)}%`} className="absolute flex flex-col items-center justify-center overflow-hidden text-center text-white hover:brightness-110"
                style={{ ...pos(r), background: heat(q.changePct), outline: "1px solid rgba(0,0,0,.15)" }}>
                {big && h > 80 && w > 50 && <Logo sym={q.symbol} size={22} />}
                {w > 26 && h > 14 && <b className="max-w-full truncate px-0.5 leading-tight" style={{ fontSize: big ? 13 : 8 }}>{q.symbol}</b>}
                {big && <span className="text-[10px]">{q.changePct >= 0 ? "+" : ""}{(q.changePct * 100).toFixed(2)}%</span>}
              </Link>);
          }))}
          {view === "Combined View" && tiles.filter((s) => s.h * sy > 40 && s.w * sx > 40).map((s) => <span key={s.name} className="pointer-events-none absolute z-10 max-w-full truncate rounded-sm bg-black/55 px-1 text-[9px] font-semibold text-white" style={{ left: `calc(${(s.x / W) * 100}% + 3px)`, top: `calc(${(s.y / H) * 100}% + 2px)`, maxWidth: `${(s.w / W) * 100}%` }}>{s.name}</span>)}
        </div>
      )}
      <p className="sec mt-3 text-sm">Grouped by sector · Box size = trading volume · Click any stock to open detail · Refreshes every 5 min</p>

      <div className="card mt-5">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5" style={{ borderBottom: "1px solid var(--bg-border)" }}>
          <div><b>Sector Performance</b><p className="sec text-xs">{perf.length} sectors · {all.length} stocks</p></div>
          <div className="flex flex-wrap gap-1.5">{[{ key: "ALL", label: "All Stocks" }, ...INDICES].map((i) => <button key={i.key} onClick={() => setPerfIdx(i.key)} className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${perfIdx === i.key ? "grad border-transparent" : "sec"}`} style={{ borderColor: perfIdx === i.key ? undefined : "var(--bg-border)" }}>{i.label}</button>)}</div>
        </div>
        <div className="grid gap-8 p-5 lg:grid-cols-2">
          <div><p className="up mb-3 text-xs font-bold">● SECTOR LEADERS</p>{bars(leaders, true)}</div>
          <div><p className="down mb-3 text-xs font-bold">● SECTOR DECLINERS</p>{bars(losers, false)}</div>
        </div>
        <div className="flex justify-between px-5 py-3 text-[11px]" style={{ borderTop: "1px solid var(--bg-border)" }}>
          <span className="sec">Click any sector to see individual stocks</span><span><span className="up mr-3">{leaders.length} gaining</span><span className="down">{losers.length} losing</span></span></div>
      </div>
    </>
  );
}
