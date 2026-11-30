# Stockifyy Data Portal

Live Pakistan Stock Exchange portal — same pages, data and theme as **portal.stockifyy.com**.
No database needed: users sign in with their Stockifyy account and the server fetches live data for them.

## Run

```bash
npm install
npm run dev
```

Open http://localhost:3001 and sign in with your Stockifyy email and password.
For production: `npm run build && npm start` (port 3000).

`.env.local` is optional — see `.env.example` (all values have safe defaults).

**Limit who can sign in:** set `ALLOWED_EMAILS=a@x.com,b@y.com` (in Vercel → Settings → Environment Variables). Empty = every Stockifyy account can sign in.

**Macro figures** (SBP rate, CPI, reserves, IMF, MPC calendar) are not available from the data API — update them in the `MANUAL FIGURES` block at the top of `src/app/(portal)/macro/page.tsx`.

## Pages

| Route | Page |
|---|---|
| `/dashboard` | Market overview, index cards, intraday chart, gainers/losers/active |
| `/macro` | Macro dashboard — IMF, SBP rate, reserves, PKR impact, CPEC stocks |
| `/stocks` | All PSX securities with index/industry filters |
| `/stocks/[symbol]` | Stock detail — overview, peers, compare, financials, fundamentals, shareholders, insider trades, news, announcements |
| `/watchlist` | Your watchlist (grouped by sector) |
| `/indices` | Sector wheel and top points contributors |
| `/heatmap` | Market heatmap and sector performance |
| `/screener` | Stock screener |
| `/news` | Market and general news |

## Structure

```
src/
  lib/auth.ts            server-only: sign-in, session cookie, data fetch
  lib/market.ts          formatting, sectors, logos
  app/api/auth           login / signup / reset / logout
  app/api/[...path]      whitelisted, signed-in-only data proxy
  app/(portal)/*         the pages
  components/            shell (sidebar/ticker), ui, charts, login page
  proxy.ts               redirects signed-out visitors to /login
```

## Security

- Session stored in an `httpOnly`, `sameSite=lax` (and `secure` in production) cookie — never readable by page scripts.
- Data proxy only allows a fixed list of read endpoints (+ watchlist add/remove), requires a session, and rejects cross-origin writes.
- Login is rate-limited per IP; strict CSP, `X-Frame-Options: DENY`, `nosniff`, HSTS in production.
- No secrets in the repo (the Supabase anon key is public by design).
