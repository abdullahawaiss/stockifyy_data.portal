import "server-only";
import { unstable_cache } from "next/cache";

// Free public data from the Pakistan Stock Exchange data portal (dps.psx.com.pk)
// and business-news RSS feeds. Pages are read as HTML and cached briefly.

const PSX = "https://dps.psx.com.pk";
const UA = { "user-agent": "Mozilla/5.0 (compatible; StockifyyPortal/1.0)" };

async function get(url: string) {
  const r = await fetch(url, { headers: UA, cache: "no-store", signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.text();
}

// ── tiny HTML helpers ──
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };
export const decode = (s: string) => s.replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e: string) =>
  e[0] === "#" ? String.fromCharCode(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m);
const text = (s: string) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
// Numbers like "1,234.5", "-0.75%", "(-0.75%)" or accounting negatives "(1,234)".
const n = (s?: string | null) => { if (s == null) return 0; const t = s.replace(/[,%\s]|Rs\./g, ""); const neg = /^\(.*\)$/.test(t) && !t.includes("-"); const v = parseFloat(t.replace(/[()]/g, "")); return isFinite(v) ? (neg ? -v : v) : 0; };
const rows = (html: string) => [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1]);
const cells = (row: string) => [...row.matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)].map((m) => ({ attr: m[1], html: m[2], text: text(m[2]), order: m[1].match(/data-order="([^"]*)"/)?.[1] }));
const between = (s: string, a: string, b: string) => { const i = s.indexOf(a); if (i < 0) return ""; const j = s.indexOf(b, i + a.length); return s.slice(i + a.length, j < 0 ? undefined : j); };

export const INDEX_KEYS = ["KSE100", "KSE30", "KMI30", "KMIALLSHR", "ALLSHR"] as const;
const LABEL: Record<string, string> = { KSE100: "KSE-100", KSE30: "KSE-30", KMI30: "KMI-30", KMIALLSHR: "KMI All Share", ALLSHR: "All Share" };

// ── Indices ──
export type Index = { key: string; label: string; current: number; change: number; changePct: number; high: number; low: number };
async function loadIndices(): Promise<Index[]> {
  const html = await get(`${PSX}/indices`);
  const table = html.slice(html.indexOf("<table"));
  const all = rows(table).map(cells).filter((c) => c.length >= 6).map((c) => {
    const key = c[0].text;
    return { key, label: LABEL[key] ?? key, high: n(c[1].order), low: n(c[2].order), current: n(c[3].order), change: n(c[4].order), changePct: n(c[5].order) / 100 };
  });
  return INDEX_KEYS.map((k) => all.find((i) => i.key === k)).filter((i): i is Index => !!i);
}

// ── Screener: every listed security with sector, index membership and valuation ──
type Screen = { symbol: string; name: string; sector: string; indexKeys: string[]; mc: number; price: number; changePct: number; change1y: number; pe: number; divYield: number; freeFloat: number; vol30: number };
async function loadScreener(): Promise<Screen[]> {
  const html = await get(`${PSX}/screener`);
  return rows(html).map(cells).filter((c) => c.length >= 11).map((c) => ({
    symbol: c[0].order ?? c[0].text, name: decode(c[0].html.match(/data-title="([^"]*)"/)?.[1] ?? ""), sector: c[1].text,
    indexKeys: c[2].text ? c[2].text.split(",") : [], mc: n(c[3].order), price: n(c[4].order), changePct: n(c[5].order) / 100,
    change1y: n(c[6].order) / 100, pe: n(c[7].order), divYield: n(c[8].order), freeFloat: n(c[9].order), vol30: n(c[10].order),
  }));
}

// ── Index constituents: price, change, weight, index points and volume ──
export type Member = { symbol: string; name: string; ldcp: number; price: number; change: number; changePct: number; weight: number; points: number; volume: number; freeFloatM: number; mcapM: number };
async function loadMembers(key: string): Promise<Member[]> {
  const html = await get(`${PSX}/indices/${encodeURIComponent(key)}`);
  return rows(html).map(cells).filter((c) => c.length >= 11).map((c) => ({
    symbol: c[0].order ?? c[0].text, name: c[1].text, ldcp: n(c[2].order), price: n(c[3].order), change: n(c[4].order), changePct: n(c[5].order) / 100,
    weight: n(c[6].text), points: n(c[7].order ?? c[7].text), volume: n(c[8].order ?? c[8].text), freeFloatM: n(c[9].text), mcapM: n(c[10].text),
  }));
}

// ── Quotes: one row per security (screener + live volume from the All Share index) ──
export type Quote = { symbol: string; name: string; price: number; change: number; changePct: number; volume: number; lastClose: number; sector: string; indexKeys: string[]; mc: number; pe: number; eps: number; divYield: number; dps: number; change1y: number; freeFloat: number; vol30: number; points: number; weight: number };
async function loadQuotes(): Promise<Quote[]> {
  const [screen, all] = await Promise.all([loadScreener(), loadMembers("ALLSHR").catch(() => [] as Member[])]);
  const live = new Map(all.map((m) => [m.symbol, m]));
  return screen.map((s) => {
    const m = live.get(s.symbol);
    const lastClose = m?.ldcp || (s.changePct > -1 ? s.price / (1 + s.changePct) : s.price);
    return {
      symbol: s.symbol, name: s.name || m?.name || s.symbol, price: m?.price || s.price, changePct: m ? m.changePct : s.changePct,
      change: m ? m.change : s.price - lastClose, volume: m?.volume ?? 0, lastClose, sector: s.sector, indexKeys: s.indexKeys, mc: s.mc,
      pe: s.pe, eps: s.pe > 0 ? s.price / s.pe : 0, divYield: s.divYield, dps: s.divYield > 0 ? (s.divYield * s.price) / 100 : 0,
      change1y: s.change1y, freeFloat: s.freeFloat, vol30: s.vol30, points: m?.points ?? 0, weight: m?.weight ?? 0,
    };
  });
}

// ── Company page ──
type Table = { periods: string[]; rows: { label: string; values: (number | null)[] }[] };
const parseTable = (html: string): Table => ({
  periods: [...html.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => text(m[1])).filter(Boolean),
  rows: rows(html).map(cells).filter((c) => c.length > 1).map((c) => ({ label: c[0].text, values: c.slice(1).map((x) => (x.text && x.text !== "-" ? n(x.text) : null)) })),
});
export type Ann = { date: string; title: string; pdf: string | null; image: string | null };
async function loadCompany(sym: string) {
  let html: string;
  try { html = await get(`${PSX}/company/${encodeURIComponent(sym)}`); } catch (e) { if (/^Error: (404|500) /.test(String(e))) return null; throw e; } // PSX answers 404/500 for unknown symbols
  if (!html.includes("quote__name")) return null;
  const stat = (scope: string, label: string) => { const m = scope.match(new RegExp(`stats_label">\\s*${label}[\\s\\S]*?stats_value[^>]*>([\\s\\S]*?)</div>`, "i")); return m ? text(m[1]) : ""; };
  // Regular-market panel of the quote box (the futures panels follow it).
  const reg = between(html, 'class="tabs__panel" data-name="REG"', 'class="tabs__panel" data-name="') || html;
  const range = (label: string) => { const v = stat(reg, label).split(/—|-/).map((x) => n(x)); return { low: v[0] ?? 0, high: v[1] ?? 0 }; };
  const profile = between(html, 'id="profile"', 'id="equity"'), equity = between(html, 'id="equity"', 'id="announcements"');
  const item = (head: string) => text(profile.match(new RegExp(`item__head">${head}</div>\\s*<p>([\\s\\S]*?)</p>`, "i"))?.[1] ?? "");
  const people = rows(between(profile, "KEY PEOPLE", "</table>")).map(cells).filter((c) => c.length >= 2).map((c) => ({ name: c[0].text, position: c[1].text }));
  const annPart = between(html, 'id="announcements"', 'id="financials"');
  const anns: Record<string, Ann[]> = {};
  for (const m of annPart.matchAll(/class="tabs__panel" data-name="([^"]+)">([\s\S]*?)(?=class="tabs__panel"|$)/g)) {
    anns[m[1]] = rows(m[2]).map(cells).filter((c) => c.length >= 3).map((c) => ({
      date: c[0].text, title: c[1].text,
      pdf: c[2].html.match(/href="(\/download\/document\/[^"]+)"/)?.[1] ? PSX + c[2].html.match(/href="(\/download\/document\/[^"]+)"/)![1] : null,
      image: c[2].html.match(/data-images="([^",]+)/)?.[1] ? `${PSX}/download/image/${c[2].html.match(/data-images="([^",]+)/)![1]}` : null,
    }));
  }
  const fin = between(html, 'id="financials"', 'id="ratios"');
  const finTables = [...fin.matchAll(/<table[\s\S]*?<\/table>/g)].map((m) => parseTable(m[0]));
  const ratios = parseTable(between(html, 'id="ratios"', 'id="payouts"').match(/<table[\s\S]*?<\/table>/)?.[0] ?? "");
  const day = range("DAY RANGE"), wk = range("52-WEEK RANGE");
  return {
    symbol: sym, name: text(between(html, 'quote__name">', "</div>")), sectorName: text(between(html, 'quote__sector">', "</div>")),
    price: n(between(html, 'quote__close">', "</div>")), change: n(between(html, 'change__value">', "</div>")), changePct: n(between(html, 'change__percent">', "</div>")) / 100,
    asOf: text(between(html, 'quote__date">', "</div>")),
    open: n(stat(reg, "Open")), high: n(stat(reg, "High")) || day.high, low: n(stat(reg, "Low")) || day.low, volume: n(stat(reg, "Volume")),
    high52: wk.high, low52: wk.low, ldcp: n(stat(reg, "LDCP")), bid: n(stat(reg, "Bid Price")), ask: n(stat(reg, "Ask Price")),
    pe: n(stat(reg, "P/E Ratio \\(TTM\\)")), change1y: n(stat(reg, "1-Year Change")) / 100, ytd: n(stat(reg, "YTD Change")) / 100,
    circuit: stat(reg, "CIRCUIT BREAKER"),
    description: text(profile.match(/BUSINESS DESCRIPTION<\/div>\s*<p>([\s\S]*?)<\/p>/)?.[1] ?? ""), people,
    address: item("ADDRESS"), website: item("WEBSITE"), registrar: item("REGISTRAR"), auditor: item("AUDITOR"), yearEnd: item("Fiscal Year End"),
    marketCap: n(stat(equity, "Market Cap")) * 1000, shares: n(stat(equity, "Shares")), faceValue: n(stat(equity, "Face Value")),
    freeFloat: n(equity.match(/Free Float<\/div><div class="stats_value[^>]*">([^<]*)</)?.[1]),
    freeFloatPct: n([...equity.matchAll(/Free Float<\/div><div class="stats_value[^>]*">([^<]*)</g)][1]?.[1]),
    financials: { annual: finTables[0] ?? null, quarterly: finTables[1] ?? null }, ratios: ratios.rows.length ? ratios : null,
    announcements: { results: anns["Financial Results"] ?? [], board: anns["Board Meetings"] ?? [], others: anns["Others"] ?? [] },
  };
}
export type Company = NonNullable<Awaited<ReturnType<typeof loadCompany>>>;

// ── News (RSS) ──
export type Article = { title: string; description: string; link: string; image?: string; source: string; date: string };
const FEEDS = {
  market: [["https://www.brecorder.com/feeds/markets", "Business Recorder"], ["https://www.dawn.com/feeds/business", "Dawn"]],
  other: [["https://www.brecorder.com/feeds/latest-news", "Business Recorder"], ["https://www.dawn.com/feeds/home", "Dawn"]],
} as const;
async function loadNews(kind: "market" | "other"): Promise<Article[]> {
  const lists = await Promise.all(FEEDS[kind].map(async ([url, source]) => {
    try {
      const xml = await get(url);
      return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].map(([it]) => {
        const tag = (t: string) => decode(it.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1]?.replace(/^<!\[CDATA\[|\]\]>$/g, "") ?? "");
        const desc = text(tag("description")).slice(0, 240);
        return { title: text(tag("title")), link: tag("link").trim(), description: desc, source, date: new Date(tag("pubDate")).toISOString(),
          image: it.match(/<media:content[^>]*url="([^"]+)"/)?.[1] ?? it.match(/<enclosure[^>]*url="([^"]+)"/)?.[1] };
      });
    } catch { return []; }
  }));
  return lists.flat().filter((a) => a.title && a.link).sort((a, b) => +new Date(b.date) - +new Date(a.date));
}

// ── Macro: live USD/PKR (open exchange-rate API, no key) ──
async function loadMacro() {
  try {
    const r = await fetch("https://open.er-api.com/v6/latest/USD", { cache: "no-store", signal: AbortSignal.timeout(10000) });
    const j = await r.json();
    return { usdPkr: j?.rates?.PKR ?? null, fetchedAt: new Date().toISOString() };
  } catch { return { usdPkr: null, fetchedAt: new Date().toISOString() }; }
}

// ── Market status (PSX regular session, Pakistan time) ──
export function marketStatus() {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Karachi" }));
  const d = now.getDay(), m = now.getHours() * 60 + now.getMinutes();
  const close = d === 5 ? 16 * 60 + 30 : 15 * 60 + 30;
  const open = d >= 1 && d <= 5 && m >= 9 * 60 + 30 && m < close;
  const pre = d >= 1 && d <= 5 && m >= 9 * 60 + 15 && m < 9 * 60 + 30;
  return { isOpen: open, label: open ? "Market Open" : pre ? "Pre-Open" : "Market Closed" };
}

// Cached (shared by every visitor)
const c = <A extends unknown[], R>(fn: (...a: A) => Promise<R>, key: string, s: number) => unstable_cache(fn, [key], { revalidate: s });
export const psx = {
  indices: c(loadIndices, "indices", 30),
  quotes: c(loadQuotes, "quotes", 30),
  members: c(loadMembers, "members", 30),
  company: c(loadCompany, "company", 300),
  news: c(loadNews, "news", 600),
  macro: c(loadMacro, "macro", 1800),
};
