import { NextRequest, NextResponse } from "next/server";
import { getSession, upstream } from "@/lib/auth";

// Only these upstream endpoints may be reached through the proxy.
const ALLOWED = /^(market\/[A-Za-z0-9_-]+(\/overview)?|stock\/[A-Za-z0-9_-]+\/(intraday|profile|peers|statement|announcements|insider|news|payouts)|watchlist|proxy\/pdf)$/;

// Short shared cache for heavy market endpoints (same for every user).
const cache = new Map<string, { t: number; body: ArrayBuffer; type: string }>();
const TTL = 20_000;

async function handle(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join("/");
  if (!ALLOWED.test(path)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (req.method !== "GET") {
    if (path !== "watchlist") return NextResponse.json({ error: "Method not allowed" }, { status: 405 });
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== req.headers.get("host")) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  }

  const session = await getSession(true);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const target = path + req.nextUrl.search;
  const shared = req.method === "GET" && path.startsWith("market/");
  const hit = shared ? cache.get(target) : undefined;
  if (hit && Date.now() - hit.t < TTL) return new NextResponse(hit.body, { headers: { "content-type": hit.type } });

  try {
    const res = await upstream(target, session, {
      method: req.method,
      headers: req.method === "GET" ? {} : { "content-type": "application/json" },
      body: req.method === "GET" ? undefined : await req.text(),
    });
    const body = await res.arrayBuffer();
    const type = res.headers.get("content-type") || "application/json";
    if (shared && res.ok) cache.set(target, { t: Date.now(), body, type });
    return new NextResponse(body, { status: res.status, headers: { "content-type": type, "cache-control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Data service unavailable" }, { status: 502 });
  }
}

export { handle as GET, handle as POST, handle as DELETE };
