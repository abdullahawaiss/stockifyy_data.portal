"use client";
import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { TrendingUp, DollarSign, Landmark, Percent, Wallet, ArrowLeftRight, Send, AlertCircle, Shield, Calendar, Building2, Info, RefreshCw, TrendingDown } from "lucide-react";
import { useApi, Logo, Loading } from "@/components/ui";
import { num, isShariah, type Index, type Quote } from "@/lib/market";

type Macro = { usdPkr: number | null; fetchedAt: string };

// ════════════════════════════════════════════════════════════════════════════
// MANUAL FIGURES — update these when SBP / PBS / IMF publish new numbers.
// (Live values — KSE-100, USD/PKR and stock prices — update by themselves.)
// ════════════════════════════════════════════════════════════════════════════
const RATE = { value: "12.00%", effective: "Effective Oct 27, 2026", last: "+50bps", lastNote: "Hike · MPC Oct 26, 2026 (9–1 vote)", lastUp: true, card: "MPC Oct 26, 2026 — Hike 50bps", corridor: "11%–13%", corridorNote: "Rate corridor: 11.00%–13.00%." };
const CARDS = {
  cpi: ["9.60%", "PBS — Oct 2026 YoY (Sep: 10.3%)"],
  forex: ["$21.6B", "SBP holdings — Nov 26"],
  currentAccount: ["−$0.85B", "SBP — Jul–Oct FY27 deficit (Oct: +$39M surplus)"],
  gdp: ["3.70%", "Real GDP growth — latest estimate"],
  remittances: ["$3.9B", "SBP — Oct 2026 workers' remittances (USD bn)"],
  gold: [3697.6, "International spot price — Nov 30, 2026"] as [number, string], // USD per troy ounce
  wti: [84.09, "WTI crude — Nov 30, 2026"] as [number, string],              // USD per barrel
};
const ALERT = { title: "IMF 4th EFF Review — Staff-Level Agreement Reached, ~$1.0B Pending Board Approval", text: "Banking, Cement, and Fertilizer stocks historically rally on tranche approvals. SBP reserves at $21.57B (Nov 6, 2026) — supported by IMF and other inflows." };
const RESERVES_NOTE = "Source: SBP weekly liquid FX reserves (latest week ended Nov 06, 2026).";
// MPC calendar: [meeting date, statement, briefing, press conf., minutes, MPR]. Add the next fiscal year's rows when SBP publishes them.
const IMF = [
  { t: "Approval", amt: 1, date: "Sep 2024", s: "received", note: "Board approved EFF" },
  { t: "1st Review", amt: 1, date: "May 2025", s: "received", note: "Board completed review" },
  { t: "2nd Review", amt: 1, date: "Dec 2025", s: "received", note: "Board completed review" },
  { t: "3rd Review", amt: 1.1, date: "May 2026", s: "received", note: "Board completed May 8" },
  { t: "4th Review", amt: 1, date: "Dec 2026", s: "upcoming", note: "Staff-level deal Oct 2026 — Board pending" },
  { t: "5th Review", amt: 1, date: "mid-2027", s: "pending", note: "Scheduled — estimated" },
  { t: "6th Review", amt: 0.9, date: "late 2027", s: "pending", note: "Final review — program end" },
];
const MPC = [
  ["2026-07-27", "27-Jul-26", "28-Jul-26", "27-Jul-26", "21-Aug-26", "10-Aug-26"],
  ["2026-09-14", "14-Sep-26", "15-Sep-26", "–", "09-Oct-26", "–"],
  ["2026-10-26", "26-Oct-26", "27-Oct-26", "26-Oct-26", "20-Nov-26", "–"],
  ["2026-12-14", "14-Dec-26", "15-Dec-26", "–", "08-Jan-27", "–"],
  ["2027-01-25", "25-Jan-27", "26-Jan-27", "25-Jan-27", "19-Feb-27", "08-Feb-27"],
  ["2027-03-08", "08-Mar-27", "09-Mar-27", "–", "02-Apr-27", "–"],
  ["2027-04-26", "26-Apr-27", "27-Apr-27", "26-Apr-27", "21-May-27", "–"],
  ["2027-06-17", "17-Jun-27", "18-Jun-27", "–", "12-Jul-27", "–"],
];
const RESERVES = [[16.16, 21.34], [16.3, 21.43], [16.38, 21.79], [15.85, 21.29], [17.19, 22.64], [16.5, 22], [17.04, 22.47], [17.12, 22.53], [21.44, 26.77], [21.56, 26.86], [21.57, 26.84]];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];
const EXPORTERS = [["SYS", "IT services billed in USD"], ["ILP", "Textile exports (apparel)"], ["NML", "Textile exports"], ["LUCK", "Cement exports + foreign ops"]];
const IMPORTERS = [["PSO", "Imported fuel costs"], ["ATRL", "Crude oil priced in USD"], ["HCAR", "Imported CKD kits"], ["INDU", "Imported CKD kits"]];
const CPEC = [
  ["HUBC", "Power", "High", "China Power Hub & Thar coal plants"], ["LUCK", "Cement", "High", "Lucky Electric (Chinese JV), cement demand"],
  ["CHCC", "Cement", "High", "Northern plant near CPEC road projects"], ["KOHC", "Cement", "High", "Northern cement for CPEC infrastructure"],
  ["PIOC", "Cement", "Medium", "Infrastructure construction demand"], ["FCCL", "Cement", "Medium", "Infrastructure construction demand"],
  ["DGKC", "Cement", "Medium", "Infrastructure construction demand"], ["PKGS", "Paper", "Low", "Industrial and packaging growth"],
];

const Section = ({ icon, title, sub, children }: { icon: ReactNode; title: string; sub: string; children: ReactNode }) => (
  <section className="card mt-5 overflow-hidden">
    <div className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: "1px solid var(--bg-border)" }}>
      <span className="grad flex h-8 w-8 items-center justify-center rounded-lg">{icon}</span>
      <div><b>{title}</b><p className="sec text-xs">{sub}</p></div>
    </div>
    <div className="p-5">{children}</div>
  </section>
);
const Stat = ({ l, v, s, c }: { l: string; v: string; s: string; c?: string }) => (
  <div className="rounded-xl border p-4" style={{ borderColor: "var(--bg-border)" }}>
    <p className="label !text-[10px]">{l}</p><p className="mt-1 text-2xl font-bold" style={{ color: c }}>{v}</p><p className="sec text-xs">{s}</p>
  </div>
);
const Note = ({ children }: { children: ReactNode }) => <p className="sec mt-3 flex items-center gap-1.5 text-[11px]"><Info size={11} />{children}</p>;

const pkt = (d: string) => {
  const t = new Date(d), z = { timeZone: "Asia/Karachi" } as const;
  return `${t.toLocaleDateString("en-GB", { ...z, day: "2-digit", month: "short", year: "numeric" }).replace(/ /g, "-")}, ${t.toLocaleTimeString("en-US", { ...z, hour: "numeric", minute: "2-digit" }).toLowerCase()}`;
};

export default function MacroPage() {
  const m = useApi<Macro>("/api/market/macro", 300_000).data;
  const kse = useApi<{ indices: Index[] }>("/api/market/indices", 60_000).data?.indices.find((i) => i.key === "KSE100");
  const quotes = useApi<{ quotes: Quote[] }>("/api/market/quotes", 120_000).data?.quotes;
  const q = useMemo(() => Object.fromEntries((quotes ?? []).map((x) => [x.symbol, x])), [quotes]);

  const today = new Date();
  const next = MPC.find((r) => new Date(r[0] + "T23:59:59") >= today);
  const days = next ? Math.ceil((new Date(next[0]).getTime() - today.getTime()) / 864e5) : 0;
  const mdate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
  const usd = m?.usdPkr ?? 0;
  const live = (v: number) => <span className={v >= 0 ? "up" : "down"}>{v >= 0 ? "+" : ""}{v.toFixed(2)}% today</span>;

  const cards: [ReactNode, string, ReactNode, ReactNode, string][] = [
    [<TrendingUp key="i" size={20} />, "KSE-100", kse ? num(kse.current) : "—", kse ? live(kse.changePct * 100) : "", "g"],
    [<DollarSign key="i" size={20} />, "USD / PKR", usd ? num(usd) : "—", "Live exchange rate", "o"],
    [<Landmark key="i" size={20} />, "SBP Policy Rate", RATE.value, RATE.card, "o"],
    [<Percent key="i" size={20} />, "CPI Inflation", CARDS.cpi[0], CARDS.cpi[1], "o"],
    [<TrendingUp key="i" size={20} />, "Gold (per oz)", "$" + num(CARDS.gold[0]), <>{CARDS.gold[1]}{usd ? <> · ≈ Rs {num(CARDS.gold[0] * usd * 0.375, 0)} per tola</> : null}</>, "g"],
    [<TrendingUp key="i" size={20} />, "WTI Crude", "$" + num(CARDS.wti[0]), CARDS.wti[1], "g"],
    [<Wallet key="i" size={20} />, "Forex Reserves", CARDS.forex[0], CARDS.forex[1], "o"],
    [<ArrowLeftRight key="i" size={20} />, "Current Account", CARDS.currentAccount[0], CARDS.currentAccount[1], CARDS.currentAccount[0].startsWith("−") ? "r" : "g"],
    [<TrendingUp key="i" size={20} />, "GDP Growth", CARDS.gdp[0], CARDS.gdp[1], "o"],
    [<Send key="i" size={20} />, "Remittances", CARDS.remittances[0], CARDS.remittances[1], "o"],
  ];
  const tint = { g: ["rgba(22,163,74,.12)", "var(--up)"], o: ["rgba(254,165,0,.14)", "var(--brand)"], r: ["rgba(220,38,38,.12)", "var(--down)"] } as const;

  const fx = (list: string[][]) => (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {list.map(([s, note]) => { const x = q[s]; return (
        <Link key={s} href={`/stocks/${s}`} className="flex items-center gap-3 rounded-xl border p-3 hover:shadow" style={{ borderColor: "var(--bg-border)" }}>
          <Logo sym={s} size={40} />
          <div className="min-w-0 flex-1"><p className="brand font-bold">{s} {x && isShariah(x) && <span className="ml-1 rounded-full bg-green-100 px-1.5 text-[9px] text-green-700">KMI</span>}</p><p className="truncate text-xs">{note}</p></div>
          <div className="text-right"><b>{x ? num(x.price) : "—"}</b>{x && <p className={`text-xs font-semibold ${x.changePct >= 0 ? "up" : "down"}`}>{x.changePct >= 0 ? "+" : ""}{(x.changePct * 100).toFixed(2)}%</p>}</div>
        </Link>); })}
    </div>
  );

  const disbursed = IMF.filter((t) => t.s === "received").reduce((a, t) => a + t.amt, 0);
  const inProg = IMF.filter((t) => t.s === "upcoming").reduce((a, t) => a + t.amt, 0);
  const last = RESERVES[RESERVES.length - 1];

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-xl font-bold">Pakistan Macro Dashboard</h1><p className="sec text-sm">IMF · SBP · PKR · Oil · Inflation — all in one place</p></div>
        <div className="sec flex items-center gap-2 text-xs"><RefreshCw size={12} />Updated: {m ? pkt(m.fetchedAt) : "—"}
          <span className="up rounded-full px-2 py-0.5 font-semibold" style={{ background: "rgba(22,163,74,.1)" }}>● 3 Live</span></div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {cards.map(([icon, l, v, s, t]) => (
          <div key={l} className="card flex items-center gap-4 p-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl" style={{ background: tint[t as keyof typeof tint][0], color: tint[t as keyof typeof tint][1] }}>{icon}</span>
            <div className="min-w-0"><p className="text-sm font-semibold">{l} <span className="up">●</span></p><p className="truncate text-2xl font-extrabold">{v}</p><p className="sec truncate text-xs" title={typeof s === "string" ? s : undefined}>{s}</p></div>
          </div>
        ))}
      </div>

      <div className="mt-5 flex items-start gap-3 rounded-xl border p-4" style={{ background: "rgba(254,165,0,.08)", borderColor: "rgba(254,165,0,.35)" }}>
        <AlertCircle size={16} className="brand mt-0.5" />
        <div><p className="brand font-semibold">{ALERT.title}</p>
          <p className="sec text-xs">{ALERT.text}</p></div>
      </div>

      <Section icon={<Shield size={16} />} title="IMF Program Tracker" sub="Extended Fund Facility (EFF) · $7.0B · Sep 2024 – 2027">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat l="Total Program" v="$7.0B" s="EFF commitment" /><Stat l="Disbursed" v={`~$${disbursed.toFixed(1)}B`} s={`${IMF.filter((t) => t.s === "received").length} of ${IMF.length} tranches`} c="var(--up)" />
          <Stat l="Remaining" v={`~$${(7 - disbursed).toFixed(1)}B`} s={`${IMF.filter((t) => t.s !== "received").length} tranches left`} c="var(--brand)" /><Stat l="Program End" v="Late 2027" s="37-month EFF" />
        </div>
        <div className="mt-5 flex justify-between text-xs"><b>Disbursement Progress</b><b className="up">~${disbursed.toFixed(1)}B of $7.0B — {Math.round((disbursed / 7) * 100)}%</b></div>
        <div className="mt-2 flex h-2 overflow-hidden rounded-full" style={{ background: "var(--bg-border)" }}>
          <div style={{ width: `${(disbursed / 7) * 100}%`, background: "var(--up)" }} /><div style={{ width: `${(inProg / 7) * 100}%`, background: "#f0b44a" }} />
        </div>
        <p className="sec mt-2 flex gap-4 text-[10px]"><span><span className="up">●</span> Received (4)</span><span><span className="brand">●</span> In Progress (1)</span><span><span className="muted">●</span> Pending (2)</span></p>
        <p className="label mt-6 !text-[11px]">Tranche Timeline</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          {IMF.map((t) => { const c = t.s === "received" ? "var(--up)" : t.s === "upcoming" ? "var(--brand)" : "var(--text-muted)"; return (
            <div key={t.t}>
              <span className="mb-2 block h-3 w-3 rounded-full" style={{ background: t.s === "pending" ? "var(--bg-border)" : c }} />
              <div className="rounded-lg border p-2.5" style={{ borderColor: "var(--bg-border)", opacity: t.s === "pending" ? 0.7 : 1 }}>
                <p className="muted text-[9px] font-bold uppercase">{t.t}</p><p className="font-bold" style={{ color: c }}>~${t.amt.toFixed(1)}B</p>
                <p className="text-xs font-semibold" style={{ color: t.s === "upcoming" ? c : undefined }}>{t.date}</p><p className="sec text-[10px]">{t.note}</p>
              </div>
            </div>); })}
        </div>
        <Note>USD values approximate (EFF is denominated in SDR). Source: IMF press releases; future dates estimated.</Note>
      </Section>

      <Section icon={<Calendar size={16} />} title="SBP Policy Rate History" sub="Monetary Policy Committee · FY27">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat l="Current Rate" v={RATE.value} s={RATE.effective} /><Stat l="Last Decision" v={RATE.last} s={RATE.lastNote} c={RATE.lastUp ? "var(--down)" : "var(--up)"} />
          <Stat l="Next MPC" v={next ? mdate(next[0]) : "—"} s={next ? (days === 0 ? "Today" : `${days} day${days === 1 ? "" : "s"} away`) : "Calendar update needed"} c="var(--brand)" /><Stat l="Rate Corridor" v={RATE.corridor} s="Floor · Ceiling (O/N repo)" />
        </div>
        <p className="label mt-6 !text-[11px]">FY27 MPC Calendar & Communications</p>
        <div className="mt-3 overflow-x-auto rounded-xl border" style={{ borderColor: "var(--bg-border)" }}>
          <table className="tbl !text-xs"><thead style={{ background: "var(--bg-hover)" }}><tr>{["MPC Meeting", "Policy Statement", "Analyst Briefing", "Press Conference", "Minutes (Week Ending)", "Monetary Policy Report"].map((h) => <th key={h} className="th !text-[10px]">{h}</th>)}</tr></thead>
            <tbody>{MPC.map((r) => { const on = r === next; return (
              <tr key={r[0]} style={on ? { background: "rgba(254,165,0,.08)" } : undefined}>
                <td className={`font-semibold ${on ? "brand" : ""}`}>{mdate(r[0])}{on && <span className="ml-2 text-[9px] font-bold">NEXT</span>}</td>
                {r.slice(1).map((c, i) => <td key={i} className="sec">{c}</td>)}
              </tr>); })}</tbody></table>
        </div>
        <Note>Dates from SBP&apos;s FY27 advance MPC calendar. {RATE.corridorNote}</Note>
      </Section>

      <Section icon={<Building2 size={16} />} title="Foreign Reserves Monitor" sub="SBP weekly data — USD billions">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat l="Total Reserves" v={`$${last[1]}B`} s="SBP + commercial banks · Nov 26" /><Stat l="SBP Holdings" v={`$${last[0]}B`} s={`${((last[0] / last[1]) * 100).toFixed(1)}% of total`} />
          <Stat l="Commercial Banks" v={`$${(last[1] - last[0]).toFixed(1)}B`} s={`${(((last[1] - last[0]) / last[1]) * 100).toFixed(1)}% of total`} />
          <Stat l="Change" v={`+$${(last[0] - RESERVES[0][0]).toFixed(1)}B`} s="SBP holdings · Jan 26 → Nov 26" c="var(--up)" />
        </div>
        <div className="mt-6 flex justify-between text-xs"><span className="label !text-[11px]">Reserve Composition — Nov 26</span><span className="sec">Total <b>${last[1]}B</b></span></div>
        <div className="mt-2 flex h-2.5 overflow-hidden rounded-full" style={{ background: "var(--bg-border)" }}><div style={{ width: `${(last[0] / last[1]) * 100}%`, background: "var(--brand)" }} /></div>
        <p className="label mt-6 !text-[11px]">Monthly Trend · 2026</p>
        <svg viewBox="0 0 1100 200" className="mt-3 w-full">
          {[0, 7, 14, 21, 28].map((v) => <g key={v}><line x1={40} x2={1100} y1={180 - v * 6} y2={180 - v * 6} stroke="var(--bg-border)" strokeDasharray="3 3" /><text x={0} y={184 - v * 6} fontSize={10} fill="var(--text-muted)">${v}B</text></g>)}
          {RESERVES.map(([s, t], i) => { const x = 60 + i * 95; const lastBar = i === RESERVES.length - 1; return (
            <g key={i}><rect x={x} y={180 - t * 6} width={48} height={(t - s) * 6} fill={lastBar ? "#94a3b8" : "#cbd5e1"} /><rect x={x} y={180 - s * 6} width={48} height={s * 6} fill={lastBar ? "#fea500" : "#fed27a"} />
              <text x={x + 24} y={196} fontSize={10} textAnchor="middle" fill="var(--text-muted)">{MONTHS[i]}</text><title>{`${MONTHS[i]}: SBP $${s}B · Banks $${(t - s).toFixed(2)}B`}</title></g>); })}
        </svg>
        <Note>{RESERVES_NOTE}</Note>
      </Section>

      <Section icon={<ArrowLeftRight size={16} />} title="Rupee Impact Analysis" sub="Who gains and who loses when the rupee weakens">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-5 py-4" style={{ background: "rgba(254,165,0,.06)", borderColor: "rgba(254,165,0,.3)" }}>
          <span><span className="brand mr-6 text-xs font-bold">USD / PKR NOW</span><b className="text-xl">{usd ? num(usd) : "—"}</b></span><span className="sec text-sm">A weaker rupee favours exporters and hurts importers.</span>
        </div>
        <p className="mt-5 flex items-center gap-2 font-semibold"><TrendingUp size={15} className="up" />Exporters</p><p className="sec mb-3 ml-6 text-xs">Earn in USD — benefit when PKR falls</p>{fx(EXPORTERS)}
        <p className="mt-5 flex items-center gap-2 font-semibold"><TrendingDown size={15} className="down" />Importers</p><p className="sec mb-3 ml-6 text-xs">Pay in USD — costs rise when PKR falls</p>{fx(IMPORTERS)}
        <Note>Prices and moves are live. FX exposure is general guidance, not a forecast or investment advice.</Note>
      </Section>

      <Section icon={<TrendingUp size={16} />} title="CPEC Beneficiary Stocks" sub="Listed companies linked to China–Pakistan Economic Corridor projects">
        {!quotes ? <Loading h={150} /> : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {CPEC.map(([s, sec, exp, note]) => { const x = q[s]; const c = exp === "High" ? ["#dcfce7", "#15803d"] : exp === "Medium" ? ["#fef3c7", "#b45309"] : ["var(--bg-hover)", "var(--text-secondary)"]; return (
              <Link key={s} href={`/stocks/${s}`} className="rounded-xl border p-4 hover:shadow" style={{ borderColor: "var(--bg-border)" }}>
                <div className="flex items-start gap-3"><Logo sym={s} size={40} />
                  <div className="min-w-0 flex-1"><p className="brand font-bold">{s} {x && isShariah(x) && <span className="ml-1 rounded-full bg-green-100 px-1.5 text-[9px] text-green-700">KMI</span>}</p><p className="truncate text-sm font-semibold">{x?.name}</p></div>
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase" style={{ background: c[0], color: c[1] }}>{exp}</span></div>
                <p className="mt-3 text-2xl font-bold">{x ? num(x.price) : "—"}</p>
                <div className="flex justify-between text-xs"><span className={`font-semibold ${(x?.changePct ?? 0) >= 0 ? "up" : "down"}`}>{x ? `${x.changePct >= 0 ? "+" : ""}${(x.changePct * 100).toFixed(2)}% today` : ""}</span><span className="sec">{sec}</span></div>
                <p className="sec mt-3 pt-3 text-sm" style={{ borderTop: "1px solid var(--bg-border)" }}>{note}</p>
              </Link>); })}
          </div>)}
        <Note>Prices are live. Exposure ratings are general guidance from public project information, not investment advice.</Note>
      </Section>
    </>
  );
}
