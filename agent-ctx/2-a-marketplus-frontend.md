# Task 2-a — MarketPlus Rebrand, Design System, Null-Safety, System Monitoring

## Summary

Rebranded the crypto dashboard to **MarketPlus** ("Smart Crypto Market Intelligence"),
applied a navy/turquoise trading-terminal design system, made every data surface
null-safe and honest (no fabricated values), added a System Monitoring section,
and fixed all ESLint errors. `bun run lint` exits **0 errors / 0 warnings**.

## Files modified / created

| File | Change |
|---|---|
| `src/app/layout.tsx` | Metadata rebrand: title/description/openGraph/keywords/authors; removed external z-cdn `icons` entry (icon.svg file convention now provides the favicon) |
| `src/app/icon.svg` | NEW — rounded #0B1624 square, #2DD4BF candlesticks + upward trend arrow + subtle "+" mark |
| `src/components/layout/site-header.tsx` | "KARO / Crypto Intelligence" → "MarketPlus / Smart Crypto Market Intelligence" (desktop brand, mobile sheet title, aria-label) |
| `src/components/layout/site-footer.tsx` | MarketPlus + tagline |
| `src/app/globals.css` | Retuned palette: navy `--background` oklch(0.16 0.03 240), charcoal-navy cards, turquoise primary `oklch(0.80 0.13 175)` (#2DD4BF-like), turquoise ring/charts; `.text-long/.bg-long/.border-long/.ring-long` + price-flash keyframes now turquoise; added `.bg-grid-navy` (2% turquoise grid, 28px); navy-tinted scrollbar |
| `src/lib/format.ts` | Added `signTone(value)` helper (long/short/default; default for null) |
| `src/app/page.tsx` | Null-safe StatCards (tone via `signTone`, "Data unavailable" hints), null-safe LivePriceCard changes, ScanResult-aware toasts (`triggered`/`not_configured`→warning/`auth_error`→error/other→error), `formatDateTime` + `timeAgo` footer, `<SystemMonitor>` section, lint fix (deferred initial fetch + `refresh` wrapper) |
| `src/components/market/system-monitor.tsx` | NEW — polls `api.health()` every 60s (setTimeout-deferred first call, `setInterval` with cleanup, `mountedRef` guard); status grid: API (version+runtime), Database/Supabase (green Connected (Xms) / red error / amber "Not configured — set SUPABASE_URL / SUPABASE_SERVICE_KEY on the Worker"), Price feed (`Live via {source}` / red Unreachable), Scan trigger (Ready / amber "GITHUB_TOKEN not set on Worker"), Last update (formatDateTime + "Refreshed Xs ago"); shows `formatDateTime(health.time)`; manual Refresh button; dots green/amber/red |
| `src/components/market/live-price-card.tsx` | `initialChange24h` now `number | null`; null → neutral muted tone + "—" (never 0%) |
| `src/app/coin/[symbol]/page.tsx` | Null-safe indicator hints/gauges (ADX gauge null instead of 0), NEW Multi-Timeframe card (15m "Unavailable — not collected by scanner"; 1h/4h RSI+trend with green/red/gray dots), "Last signal" row (`formatDateTime(last_signal_at)`), honest Signal Snapshot (Direction "Unavailable" when no signal, confidence "—" instead of 0%), TrendCell shows "Unavailable"; lint fix |
| `src/components/coin/indicator-grid.tsx` | null value renders muted **Unavailable** Badge instead of "—"; gauge skipped when null |
| `src/components/coin/derivatives-panel.tsx` | Removed `?? 0` fabrications; all format helpers receive null → "—"; OI change / ratio bar / liquidation bars render gray "unavailable" bars when data missing; "Derivatives data is unavailable" hint when ALL fields null; tones via `signTone` |
| `src/components/coin/smc-panel.tsx` | direction null → "Unavailable" (not "Neutral"); score null → "—" and slider marker hidden ("Score unavailable"); BOS/CHoCH/Structure null → "Unavailable" |
| `src/components/coin/signal-card.tsx` | PriceCell accepts `number | string | null`, optional icon, `raw` mode; Risk/Reward renders "1.50R" properly (fixes pre-existing TS error) |
| `src/app/scanner/page.tsx` | `SortHeader` extracted to module scope (fixes 8 react-hooks/static-components errors), `window.location.href` → `useRouter().push` (fixes warning), null-safe cells preserved; lint fix |
| `src/app/signals/page.tsx`, `src/app/news/page.tsx`, `src/components/market/news-ticker.tsx`, `src/components/market/recent-signals.tsx` | load/refresh restructure for react-hooks/set-state-in-effect (see pattern below) |
| `src/components/market/fear-greed.tsx` | Score derived via `useMemo` from props (removed state+effect) |
| `src/hooks/use-mobile.ts` | Rewritten with `useSyncExternalStore` |
| `src/hooks/use-live-prices.ts` | `applyPrices` accepts `number | null` (MarketOverview prices may be null) |
| `src/components/ui/carousel.tsx` | `onSelect` no longer called synchronously in effect body — wrapped in `requestAnimationFrame`; cleanup now also `off("reInit")` |

## ESLint fix pattern (for future agents)

`react-hooks/set-state-in-effect` flags ANY function containing setState that is
called directly in an effect body — even if the setState happens after `await`
(the rule does not model await boundaries). Verified empirically:

- FAILS: `useEffect(() => { void load(); }, [load])` where `load` is async with setState after await
- PASSES: `useEffect(() => { const t = setTimeout(() => void load(), 0); return () => clearTimeout(t); }, [load])`
- PASSES: inline async IIFE with await-before-setState; `.then()` callbacks; interval callbacks

Pattern used everywhere: `load` (useCallback, no leading setLoading) is used by
event handlers (Refresh buttons call a `refresh` wrapper that does
`setLoading(true)` first, preserving skeleton-on-refresh UX); the effect defers
the initial call via `setTimeout(..., 0)` with cleanup.

## Verification

- `bun run lint` → exit 0 (0 errors, 0 warnings; was 16 errors + 1 warning)
- `bunx tsc --noEmit` → all owned src/ files clean. Remaining errors are ALL outside this task's ownership:
  - `src/lib/scanner-data.ts(329,332)` — backend-owned file (DO NOT MODIFY list): `symbol.toUpperCase()` on a possibly-undefined param. Pre-existing from backend edits.
  - `examples/websocket/*` — missing socket.io deps (reference demos, pre-existing)
  - `skills/image-edit/scripts/image-edit.ts` — SDK type mismatch (pre-existing)
- Smoke tests: `/`, `/scanner`, `/signals`, `/news`, `/coin/BTC` all 200; `/icon.svg` 200 and wired as `<link rel="icon">`; `/api/v1/health` polled by the new SystemMonitor (visible in dev.log).

## Notes for next agents

- Only remaining "KARO" string in src/ is the GitHub repo slug default
  (`karo7050/crypto-scanner`) in `src/app/api/v1/scan/run/route.ts` — backend-owned, not UI branding.
- "Crypto Intelligence Dashboard" appears in code comments only inside
  `src/lib/api.ts` / `src/types/index.ts` (both backend-owned).
- Theme tokens unchanged in name; only values retuned — all shadcn components keep working.
- `Sonner` `toast.warning` is used for `not_configured` scan results.
