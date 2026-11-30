# Stockifyy Data Portal

Pakistan Stock Exchange portal. Independent: no database, no third-party account system.
Market data comes from the public **PSX data portal** (dps.psx.com.pk); news from **Business Recorder** and **Dawn** RSS.

## Run

```bash
npm install
npm run dev
```

Open http://localhost:3001 — in development the demo user `mufeez@gmail.com / 12345678` works without any setup.

## Deploy (Vercel)

Set one environment variable (Settings → Environment Variables), then redeploy:

| Name | Example |
|---|---|
| `PORTAL_USERS` | `mufeez@gmail.com:12345678, ali@site.com:StrongPass1` |
| `AUTH_SECRET` (optional) | any long random text |

Without `PORTAL_USERS` nobody can sign in on the live site.

**Continue with Google (optional):** create an OAuth client (Web application) in Google Cloud Console → APIs & Services → Credentials, with redirect URI `https://stockifyy-data-portal.vercel.app/api/auth/google/callback`, then add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in Vercel. The Google button appears automatically. Only emails in `PORTAL_USERS` get in; list an email without `:password` to allow Google sign-in only (e.g. `sara@gmail.com`).
To avoid storing a plain password, run `npm run hash-password -- "StrongPass1"` and use the output: `ali@site.com:scrypt$...`.

## Pages

Dashboard · Macro · Stocks · Stock detail (overview, peers, compare, financials, fundamentals, news, announcements) · Watchlist · Indices · Heatmap · Screener · News

- **Watchlist** is saved in each user's browser.
- **Macro figures** that PSX does not publish (SBP rate, CPI, reserves, IMF, gold, oil) are in the `MANUAL FIGURES` block at the top of `src/app/(portal)/macro/page.tsx`.
- PSX's free site has no intraday chart, shareholding or insider-trade data, so those are not shown.

## Structure

```
src/lib/psx.ts         server: reads PSX pages + news RSS (cached 30s–10min)
src/lib/auth.ts        server: users from PORTAL_USERS, signed httpOnly cookie
src/lib/market.ts      shared types and formatting
src/lib/watchlist.ts   browser watchlist
src/app/api/*          login/logout and read-only market data (signed-in only)
src/app/(portal)/*     pages
```
