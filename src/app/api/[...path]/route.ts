import { NextRequest, NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getSession, saveSession, upstream, type Session } from "@/lib/auth";

// Only these upstream endpoints may be reached through the proxy.
const ALLOWED = /^(market\/[A-Za-z0-9_-]+(\/overview)?|stock\/[A-Za-z0-9_-]+\/(intraday|profile|peers|statement|announcements|insider|news|payouts)|watchlist|proxy\/pdf)$/;

// Market data is the same for every user, so it is cached once and shared
// (Vercel Data Cache): seconds to keep each kind of response.
function ttl(path: string) {
  if (path === "watchlist" || path === "proxy/pdf") return 0;               // per-user / binary
  if (/^stock\/[^/]+\/(profile|statement|peers|announcements|insider|payouts)$/.test(path)) return 600;
  if (/^market\/(news|news-general|macro)$|^stock\/[^/]+\/news$/.test(path)) return 300;
  return 20;                                                                  // live prices, indices, intraday
}

type Res = { status: number; type: string; body: string };
async function fetchUp(target: string, s: Session): Promise<Res> {
  const r = await upstream(target, s);
  const body = await r.text();
  if (!r.ok) throw new Error(String(r.status)); // never cache errors
  return { status: r.status, type: r.headers.get("content-type") || "application/json", body };
}

const json = (error: string, status: number) => NextResponse.json({ error }, { status });

async function handle(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join("/");
  if (!ALLOWED.test(path)) return json("Not found", 404);
  if (req.method !== "GET") {
    if (path !== "watchlist") return json("Method not allowed", 405);
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== req.headers.get("host")) return json("Bad origin", 403);
  }

  const session = await getSession(true);
  if (!session) return json("Unauthorized", 401);

  const target = path + req.nextUrl.search;
  const seconds = req.method === "GET" ? ttl(path) : 0;
  try {
    if (seconds) {
      const r = await unstable_cache(() => fetchUp(target, session), ["up", target], { revalidate: seconds })();
      return new NextResponse(r.body, { headers: { "content-type": r.type, "cache-control": "private, no-store" } });
    }
    const res = await upstream(target, session, {
      method: req.method,
      headers: req.method === "GET" ? {} : { "content-type": "application/json" },
      body: req.method === "GET" ? undefined : await req.text(),
    });
    if (res.status === 401) { await saveSession(null); return json("Unauthorized", 401); }
    return new NextResponse(await res.arrayBuffer(), { status: res.status, headers: { "content-type": res.headers.get("content-type") || "application/json", "cache-control": "private, no-store" } });
  } catch (e) {
    const code = Number((e as Error).message);
    if (code === 401) { await saveSession(null); return json("Unauthorized", 401); }
    return json("Data service unavailable", code >= 400 && code < 600 ? code : 502);
  }
}

export { handle as GET, handle as POST, handle as DELETE };
