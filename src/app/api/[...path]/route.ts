import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { psx, marketStatus, INDEX_KEYS } from "@/lib/psx";

const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "cache-control": "private, no-store" } });

// Read-only market data for signed-in users. Everything comes from public PSX pages and news RSS.
export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  if (!(await getSession())) return json({ error: "Unauthorized" }, 401);
  const [a, b, c] = (await params).path;
  const q = req.nextUrl.searchParams;
  try {
    if (a === "market") {
      if (b === "status") return json(marketStatus());
      if (b === "indices") return json({ indices: await psx.indices() });
      if (b === "quotes") return json({ quotes: await psx.quotes() });
      if (b === "macro") return json(await psx.macro());
      if (b === "members" && INDEX_KEYS.includes(c as (typeof INDEX_KEYS)[number])) return json({ members: await psx.members(c) });
      if (b === "news") {
        const kind = q.get("kind") === "other" ? "other" : "market", range = q.get("range");
        const since = range === "today" ? Date.now() - 864e5 : range === "week" ? Date.now() - 7 * 864e5 : 0;
        return json({ data: (await psx.news(kind)).filter((x) => +new Date(x.date) >= since) });
      }
    }
    if (a === "stock" && b && /^[A-Z0-9-]{1,15}$/i.test(b)) {
      const co = await psx.company(b.toUpperCase());
      return co ? json({ data: co }) : json({ error: "Not found" }, 404);
    }
  } catch {
    return json({ error: "PSX data is temporarily unavailable. Please try again shortly." }, 502);
  }
  return json({ error: "Not found" }, 404);
}
