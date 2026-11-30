// Shared, client-safe market helpers: types, sector names, formatting, logos.
import logos from "./logos.json";

export type Quote = {
  symbol: string; name: string; price: number; open: number; high: number; low: number;
  change: number; changePct: number; volume: number; high52: number; low52: number; lastClose: number;
  eps: number; dps: number; sector: string; indexKeys: string[]; xd: boolean; xb: boolean; xr: boolean;
  mc: number; sharesOut: number; bvps: number; roe: number; pat: number;
};
export type Index = { key: string; label: string; current: number; change: number; changePct: number };

export const INDICES = [
  { key: "KSE100", label: "KSE-100" }, { key: "KSE30", label: "KSE-30" }, { key: "KMI30", label: "KMI-30" },
  { key: "KMIALLSHR", label: "KMI All Share" }, { key: "ALLSHR", label: "All Share" },
];

export const SECTORS: Record<string, string> = {"0801":"Automobiles","0802":"Auto Parts & Accessories","0803":"Cable & Electrical","0804":"Cement","0805":"Chemical","0806":"Closed-End Mutual Fund","0807":"Commercial Banks","0808":"Engineering","0809":"Fertilizers","0810":"Food & Personal Care","0811":"Glass & Ceramics","0812":"Insurance","0813":"Investment Companies","0814":"Jute","0815":"Leasing Companies","0816":"Leather & Tanneries","0818":"Miscellaneous","0819":"Modarbas","0820":"Oil & Gas Exploration","0821":"Oil & Gas Marketing","0822":"Paper & Board","0823":"Pharmaceuticals","0824":"Power Generation","0825":"Refinery","0826":"Sugar & Allied","0827":"Synthetic & Rayon","0828":"Technology & Comm.","0829":"Textile Composite","0830":"Textile Spinning","0831":"Textile Weaving","0832":"Tobacco","0833":"Transport","0834":"Vanaspati & Allied","0835":"Woolen","0836":"REIT","0837":"ETFs","0838":"Real Estate","0839":"Textile (Other)"};
export const SECTORS_SHORT: Record<string, string> = {...SECTORS,"0802":"Auto Parts","0806":"Closed-End MF","0813":"Inv. Companies","0815":"Leasing","0816":"Leather","0820":"Oil & Gas Expl.","0821":"Oil & Gas Mktg.","0828":"Technology","0834":"Vanaspati"};
export const SECTORS_LONG: Record<string, string> = {...SECTORS,"0801":"Automobile Assembler","0802":"Automobile Parts & Accessories","0803":"Cable & Electrical Goods","0809":"Fertilizer","0810":"Food & Personal Care Products","0819":"Modarabas","0820":"Oil & Gas Exploration Companies","0821":"Oil & Gas Marketing Companies","0823":"Pharmaceutical","0824":"Power Generation & Distribution","0826":"Sugar & Allied Industries","0828":"Technology & Communication","0831":"Woollen","0834":"Vanaspati & Allied Industries","0835":"Steel - Alloy","0836":"Real Estate Investment Trust"};
export const sector = (code?: string) => SECTORS[code ?? ""] ?? "Other";

const CDN = "https://d1ehrfgrja6bld.cloudfront.net/company_logos/";
export function logoUrl(sym: string): string | null {
  const v = (logos as Record<string, string | number>)[sym];
  return v === undefined ? null : CDN + (v === 1 ? sym : v) + ".svg";
}

// ── Formatting ──
const nf = (d: number) => new Intl.NumberFormat("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
export const num = (v: number | null | undefined, d = 2) => (v == null || !isFinite(v) ? "—" : nf(d).format(v));
export const sign = (v: number, d = 2) => (v >= 0 ? "+" : "") + num(v, d);
export const pct = (v: number, d = 2) => sign(v, d) + "%";
export function compact(v: number | null | undefined, d = 1): string {
  if (v == null || !isFinite(v)) return "—";
  const a = Math.abs(v);
  if (a >= 1e12) return (v / 1e12).toFixed(2) + "T";
  if (a >= 1e9) return (v / 1e9).toFixed(2) + "B";
  if (a >= 1e6) return (v / 1e6).toFixed(2) + "M";
  if (a >= 1e3) return (v / 1e3).toFixed(d) + "K";
  return String(Math.round(v));
}
export const tone = (v: number) => (v > 0 ? "up" : v < 0 ? "down" : "muted");
const ISL_ETF = /^(MZNP?ETF|MIIETF|MZNETF|[A-Z]+SHETF|[A-Z]+ISLETF)/i;
export const isShariah = (q: { symbol?: string; indexKeys?: string[] }) =>
  (!!q.symbol && ISL_ETF.test(q.symbol)) || !!q.indexKeys?.some((k) => k === "KMI30" || k === "KMIALLSHR");
export const fmtDate = (d: string | number | Date, o: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" }) =>
  new Date(d).toLocaleDateString("en-GB", o);
export function ago(d: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  return `${Math.round(m / 1440)}d ago`;
}

/** Rights-entitlement symbols (e.g. "SHDTR", "ABCR1") are hidden from default lists. */
export const isRight = (s: string) => /R\d*$/.test(s.toUpperCase()) && !["DCR", "GRR"].includes(s.toUpperCase());
