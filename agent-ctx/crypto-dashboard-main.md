# Task: Crypto Intelligence Dashboard (Next.js frontend)

## Summary

Built a complete dark-themed Crypto Intelligence Dashboard as a Next.js 16
App Router frontend that consumes the FastAPI backend on port 8000
(routed through the Caddy gateway via the `XTransformPort=8000` query
parameter).

All five pages were implemented from scratch in the existing project:

| Route                  | File                                                |
|------------------------|-----------------------------------------------------|
| `/`                    | `src/app/page.tsx`                                  |
| `/scanner`             | `src/app/scanner/page.tsx`                          |
| `/coin/[symbol]`       | `src/app/coin/[symbol]/page.tsx`                    |
| `/signals`             | `src/app/signals/page.tsx`                          |
| `/news`                | `src/app/news/page.tsx`                             |

## Architecture

- **API layer** — `src/lib/api.ts` builds relative URLs with
  `?XTransformPort=8000` so every request is routed by the Caddy gateway
  to the FastAPI backend. Exposes typed functions for each endpoint
  (`marketOverview`, `coins`, `coinAnalysis`, `signals`, `activeSignals`,
  `news`, `performance`, `runScan`) plus `buildMarketWsUrl()` for the
  WebSocket.
- **Types** — `src/types/index.ts` defines `MarketOverview`, `CoinRow`,
  `CoinAnalysis`, `Signal`, `NewsItem`, `PerformanceStats`, etc.
- **Live prices** — `src/hooks/use-live-prices.ts` opens a WebSocket to
  `/ws/market?XTransformPort=8000` and falls back to polling
  `/api/v1/market/overview` every 5s if the socket fails.
- **Layout** — `src/components/layout/site-header.tsx` provides a
  responsive sticky nav (Sheet drawer on mobile), `site-footer.tsx`
  sticks to the viewport bottom via `mt-auto` on a `min-h-screen flex
  flex-col` root.
- **Theme** — forced dark theme via `className="dark"` on `<html>` plus
  a custom black/dark-gray color palette in `globals.css`. Added
  `.text-long` / `.text-short` utilities (green/red) and price-flash /
  ticker animations.
- **Shared UI** — `src/components/common/badges.tsx` (DirectionBadge,
  ChangeText, RsiCell, ConfidenceBar) and `states.tsx` (ErrorState,
  EmptyState) keep pages consistent.
- **Domain components**
  - `market/` — `live-price-card`, `stat-card`, `fear-greed`,
    `news-ticker`, `recent-signals`
  - `coin/` — `indicator-grid`, `smc-panel`, `derivatives-panel`,
    `signal-card`
  - `signals/` — `signal-table`, `performance-panel`
  - `news/` — `news-card`

## Backend

The FastAPI backend in `download/crypto_scanner/api/server.py` was not
running. Started it with:

```
cd /home/z/my-project/download/crypto_scanner
nohup python3 -m uvicorn api.server:app --host 0.0.0.0 --port 8000 &
```

Verified health, market overview, coins, news endpoints respond. The
backend serves real BTC/ETH prices from CCXT and Coinalyze data.

## Verification

- `bun run lint` — clean (0 errors, 0 warnings).
- All routes return HTTP 200 through Caddy on port 81:
  `/`, `/scanner`, `/signals`, `/news`, `/coin/BTC`.
- API gateway routing confirmed:
  `GET /api/v1/market/overview?XTransformPort=8000` returns real JSON.

## Notes

- The dashboard uses client-side fetching throughout to keep the
  real-time WebSocket + polling logic consistent and because the
  sandbox requires relative URLs (no absolute server URLs).
- `Ethereum` is not exported by `lucide-react`; substituted `Hexagon`
  for the ETH icon. `AlertCircle`/`CheckCircle2`/`BarChart3` were also
  replaced with `CircleAlert`/`CircleCheckBig`/`ChartColumn`.
- The Fear & Greed indicator is a transparent placeholder computed from
  BTC funding rate and L/S ratio until the backend ships an official
  value.
