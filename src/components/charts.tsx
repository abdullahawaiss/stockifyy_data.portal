"use client";
import { useState, type ReactNode } from "react";

/** Responsive area/line chart with hover read-out. */
export function AreaChart({ points, labels, height = 280, fmt = (v: number) => v.toFixed(2), up: upProp }: { points: number[]; labels?: string[]; height?: number; fmt?: (v: number) => string; up?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) return <div className="muted flex items-center justify-center text-sm" style={{ height }}>No intraday data yet</div>;
  const W = 1000, H = height, pad = 8;
  const min = Math.min(...points), max = Math.max(...points), span = max - min || 1;
  const x = (i: number) => (i / (points.length - 1)) * W;
  const y = (v: number) => pad + (1 - (v - min) / span) * (H - pad * 2);
  const line = points.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("");
  const up = upProp ?? points[points.length - 1] >= points[0];
  const c = up ? "var(--up)" : "var(--down)";
  return (
    <div className="relative" style={{ height }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setHover(Math.round(((e.clientX - r.left) / r.width) * (points.length - 1))); }}>
        <path d={`${line}L${W},${H}L0,${H}Z`} fill={c} opacity={0.13} />
        <path d={line} fill="none" stroke={c} strokeWidth={3} vectorEffect="non-scaling-stroke" />
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={0} y2={H} stroke="var(--text-muted)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
      </svg>
      {hover != null && (
        <div className="card pointer-events-none absolute top-2 px-2.5 py-1.5 text-xs shadow" style={{ left: `min(calc(${(hover / (points.length - 1)) * 100}% + 8px), calc(100% - 130px))` }}>
          <b>{fmt(points[hover])}</b>{labels && <span className="muted ml-2">{labels[hover]}</span>}
        </div>
      )}
    </div>
  );
}

export function Sparkline({ values, w = 64, h = 22 }: { values: (number | null)[]; w?: number; h?: number }) {
  const v = values.filter((n): n is number => n != null && isFinite(n));
  if (v.length < 2) return <span className="muted">—</span>;
  const min = Math.min(...v), max = Math.max(...v), s = max - min || 1;
  const pts = v.map((n, i) => `${(i / (v.length - 1)) * w},${h - 2 - ((n - min) / s) * (h - 4)}`);
  return (
    <svg width={w} height={h}>
      {pts.slice(1).map((p, i) => {
        const [x1, y1] = pts[i].split(","), [x2, y2] = p.split(",");
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={v[i + 1] >= v[i] ? "var(--up)" : "var(--down)"} strokeWidth={1.5} />;
      })}
    </svg>
  );
}

export type Slice = { key: string; label: string; value: number; color: string };
export function Donut({ slices, size = 320, center, active, onPick }: { slices: Slice[]; size?: number; center: ReactNode; active?: string | null; onPick?: (k: string) => void }) {
  const total = slices.reduce((a, s) => a + s.value, 0) || 1;
  const R = size / 2, r = R * 0.62;
  let a0 = -Math.PI / 2;
  const arc = (a1: number, a2: number, ro: number, ri: number) => {
    const large = a2 - a1 > Math.PI ? 1 : 0;
    const p = (a: number, rr: number) => `${R + rr * Math.cos(a)},${R + rr * Math.sin(a)}`;
    return `M${p(a1, ro)}A${ro},${ro} 0 ${large} 1 ${p(a2, ro)}L${p(a2, ri)}A${ri},${ri} 0 ${large} 0 ${p(a1, ri)}Z`;
  };
  return (
    <div className="relative mx-auto" style={{ width: size, height: size, maxWidth: "100%" }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full">
        {slices.map((s) => {
          const a1 = a0, a2 = a0 + (s.value / total) * Math.PI * 2 - 0.004; a0 += (s.value / total) * Math.PI * 2;
          const on = active === s.key;
          return <path key={s.key} d={arc(a1, a2, on ? R - 2 : R - 10, r)} fill={s.color} opacity={active && !on ? 0.45 : 1}
            className="cursor-pointer transition-all" onClick={() => onPick?.(s.key)}><title>{s.label}</title></path>;
        })}
        <circle cx={R} cy={R} r={r - 8} fill="var(--bg-card)" stroke="var(--bg-border)" pointerEvents="none" />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">{center}</div>
    </div>
  );
}

/** Squarified treemap layout. */
export type Rect = { x: number; y: number; w: number; h: number };
export function squarify<T extends { value: number }>(items: T[], box: Rect): (T & Rect)[] {
  const out: (T & Rect)[] = [];
  const list = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  let { x, y, w, h } = box;
  let rest = list.reduce((a, i) => a + i.value, 0);
  let i = 0;
  while (i < list.length) {
    const short = Math.min(w, h), scale = (w * h) / rest;
    let row: T[] = [], rowSum = 0, best = Infinity;
    while (i < list.length) {
      const next = [...row, list[i]], sum = rowSum + list[i].value;
      const side = (sum * scale) / short;
      const worst = Math.max(...next.map((n) => { const l = (n.value * scale) / side; return Math.max(side / l, l / side); }));
      if (worst > best) break;
      row = next; rowSum = sum; best = worst; i++;
    }
    const side = (rowSum * scale) / short;
    let off = 0;
    for (const n of row) {
      const len = (n.value * scale) / side;
      out.push(w >= h ? { ...n, x, y: y + off, w: side, h: len } : { ...n, x: x + off, y, w: len, h: side });
      off += len;
    }
    if (w >= h) { x += side; w -= side; } else { y += side; h -= side; }
    rest -= rowSum;
  }
  return out;
}

/** Heat colour for a % change (fraction, e.g. 0.012 = 1.2%). */
export function heat(pct: number) {
  const p = pct * 100;
  if (p >= 5) return "#14532d"; if (p >= 2.5) return "#15803d"; if (p >= 1) return "#22c55e"; if (p >= 0) return "#4ade80";
  if (p > -1) return "#f87171"; if (p > -2.5) return "#ef4444"; if (p > -5) return "#dc2626"; return "#991b1b";
}

/** Diverging bars: stocks adding (green, top) and removing (red, bottom) index points. */
export function ContribChart({ items, onPick, max: maxBars = 15 }: { items: { s: string; pts: number }[]; onPick?: (s: string) => void; max?: number }) {
  const sorted = [...items].filter((x) => x.pts !== 0).sort((a, b) => Math.abs(b.pts) - Math.abs(a.pts));
  const g = sorted.filter((x) => x.pts > 0).slice(0, maxBars), l = sorted.filter((x) => x.pts < 0).slice(0, maxBars);
  const max = Math.max(...g.map((x) => x.pts), ...l.map((x) => -x.pts), 1e-9), n = Math.max(g.length, l.length, 1);
  if (!sorted.length) return <div className="muted py-16 text-center text-sm">No index movement yet</div>;
  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${70 + n * 72} 380`} className="mt-2 w-full min-w-[640px]">
        <defs>
          <linearGradient id="gUp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#22c55e" /><stop offset="1" stopColor="#166534" /></linearGradient>
          <linearGradient id="gDn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ef4444" /><stop offset="1" stopColor="#7f1d1d" /></linearGradient>
        </defs>
        <line x1={60} x2={70 + n * 72} y1={190} y2={190} stroke="#fea500" />
        <text x={0} y={30} fontSize={10} fill="var(--text-secondary)">+{max.toFixed(2)}</text><text x={0} y={355} fontSize={10} fill="var(--text-secondary)">-{max.toFixed(2)}</text>
        {Array.from({ length: n }).map((_, i) => {
          const a = g[i], b = l[i], x = 75 + i * 72, ha = a ? (a.pts / max) * 160 : 0, hb = b ? (-b.pts / max) * 160 : 0;
          return <g key={i}>
            {a && <g className="cursor-pointer" onClick={() => onPick?.(a.s)}><rect x={x} y={190 - ha} width={54} height={ha} rx={3} fill="url(#gUp)" />
              <text x={x + 27} y={170 - ha} fontSize={10} textAnchor="middle" fontWeight={700} fill="var(--up)">+{a.pts.toFixed(2)}</text>
              <text x={x + 27} y={181 - ha} fontSize={9} textAnchor="middle" fontWeight={700} fill="var(--text-primary)">{a.s}</text></g>}
            {b && <g className="cursor-pointer" onClick={() => onPick?.(b.s)}><rect x={x} y={190} width={54} height={hb} rx={3} fill="url(#gDn)" />
              <text x={x + 27} y={202 + hb} fontSize={10} textAnchor="middle" fontWeight={700} fill="var(--down)">{b.pts.toFixed(2)}</text>
              <text x={x + 27} y={213 + hb} fontSize={9} textAnchor="middle" fontWeight={700} fill="var(--text-primary)">{b.s}</text></g>}
          </g>;
        })}
      </svg>
    </div>
  );
}
