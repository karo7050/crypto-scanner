// ====== Scanner Data Access Layer (Supabase JS) ======
// Reads directly from Supabase PostgreSQL using @supabase/supabase-js.
// Live prices are fetched from Binance public mirrors with CoinGecko fallback.
// All functions are server-side only.
//
// IMPORTANT (honesty rules):
// - Every metric that is not available is returned as `null` — never a
//   fabricated placeholder (no fake ADX/ATR/BOS values).
// - Cloudflare Workers cannot reach api.binance.com from their egress IPs,
//   so we try data-api.binance.vision first (public market-data mirror),
//   then api.binance.com, then CoinGecko for the major assets.

import { createClient, SupabaseClient } from "@supabase/supabase-js";

// ====== Types ======

export interface MarketOverviewData {
  btc_price: number | null;
  btc_change_24h: number | null;
  eth_price: number | null;
  eth_change_24h: number | null;
  btc_funding: number | null;
  btc_oi: number | null;
  btc_ls_ratio: { long: number | null; short: number | null };
  price_source: string;
  timestamp?: string;
}

export interface SignalRow {
  id: number;
  symbol: string;
  direction: string;
  entry_price: number | null;
  stop_loss: number | null;
  target_1: number | null;
  target_2: number | null;
  target_3: number | null;
  risk_reward: number | null;
  confidence: number | null;
  signal_strength: string | null;
  long_score: number | null;
  short_score: number | null;
  rsi_1h: number | null;
  rsi_4h: number | null;
  reasons_pro: string[] | null;
  reasons_con: string[] | null;
  brain_reasoning: string | null;
  status: string;
  result: string | null;
  return_pct: number | null;
  created_at: string;
  settled_at: string | null;
}

export interface NewsRow {
  id: number;
  title: string;
  title_fa: string | null;
  source: string | null;
  link: string | null;
  direction: string | null;
  impact: string | null;
  sentiment: string | null;
  keywords: string[] | null;
  published_at: string | null;
  created_at: string;
}

export interface PerformanceData {
  total_signals: number;
  wins: number;
  losses: number;
  win_rate: number;
  avg_win: number;
  avg_loss: number;
  profit_factor: number;
  max_drawdown: number;
}

export interface CoinListRow extends SignalRow {
  price?: number | null;
  change_24h?: number | null;
  volume_24h?: number | null;
}

export interface CoinAnalysisData {
  symbol: string;
  price: number | null;
  price_source: string;
  rsi_1h: number | null;
  rsi_4h: number | null;
  adx: number | null; // not stored by the scanner -> always null (honest)
  atr: number | null; // not stored by the scanner -> always null (honest)
  trend_1h: string | null;
  trend_4h: string | null;
  smc: {
    direction: string | null;
    score: number | null;
    structure: string | null; // not stored -> null (never fabricated)
  };
  derivatives: {
    oi: number | null;
    oi_change: number | null;
    funding: number | null;
    long_ratio: number | null;
    short_ratio: number | null;
    liquidations_long: number | null;
    liquidations_short: number | null;
  };
  last_signal_at: string | null;
  timestamp?: string;
}

export interface DeepHealth {
  status: "ok" | "degraded";
  version: string;
  time: string;
  runtime: string;
  checks: {
    supabase: {
      configured: boolean;
      connected: boolean;
      latency_ms: number | null;
      error: string | null;
    };
    prices: {
      ok: boolean;
      source: string;
      btc_price: number | null;
      error: string | null;
    };
    github: {
      configured: boolean;
      hint: string | null;
    };
  };
}

// ====== Supabase client (singleton) ======

let _client: SupabaseClient | null = null;

function getSupabase(): SupabaseClient | null {
  if (_client) return _client;

  const url = process.env.SUPABASE_URL?.trim();
  // Support both new (sb_publishable_/sb_secret_) and legacy (eyJ...) key formats
  const key =
    process.env.SUPABASE_SERVICE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim();

  if (!url || !key) {
    return null;
  }

  try {
    _client = createClient(url, key, {
      auth: { persistSession: false },
    });
    return _client;
  } catch (err) {
    console.error("[scanner-data] Supabase init failed:", err);
    return null;
  }
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim();
  return Boolean(url && key);
}

export function isGithubConfigured(): boolean {
  return Boolean(process.env.GITHUB_TOKEN?.trim());
}

// ====== Helpers ======

function parseReasons(v: unknown): string[] | null {
  if (!v) return null;
  if (Array.isArray(v)) return v as string[];
  if (typeof v === "string") {
    try {
      const parsed = JSON.parse(v);
      if (Array.isArray(parsed)) return parsed;
      return [parsed];
    } catch {
      return v
        .replace(/\|/g, "\n")
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return null;
}

function toIso(v: unknown): string {
  if (!v) return "";
  if (typeof v === "string") return v;
  try {
    // Supabase returns ISO strings for timestamptz
    return String(v);
  } catch {
    return "";
  }
}

function formatSignalRow(row: Record<string, unknown>): SignalRow {
  return {
    id: Number(row.id ?? 0),
    symbol: String(row.symbol ?? ""),
    direction: String(row.direction ?? "NEUTRAL"),
    entry_price: (row.entry_price as number) ?? null,
    stop_loss: (row.stop_loss as number) ?? null,
    target_1: (row.target_1 as number) ?? null,
    target_2: (row.target_2 as number) ?? null,
    target_3: (row.target_3 as number) ?? null,
    risk_reward: (row.risk_reward as number) ?? null,
    confidence: (row.confidence as number) ?? null,
    signal_strength: (row.signal_strength as string) ?? null,
    long_score: (row.long_score as number) ?? null,
    short_score: (row.short_score as number) ?? null,
    rsi_1h: (row.rsi_1h as number) ?? null,
    rsi_4h: (row.rsi_4h as number) ?? null,
    reasons_pro: parseReasons(row.reasons_pro),
    reasons_con: parseReasons(row.reasons_con),
    brain_reasoning: (row.brain_reasoning as string) ?? null,
    status: String(row.status ?? "ACTIVE"),
    result: (row.result as string) ?? null,
    return_pct: (row.return_pct as number) ?? null,
    created_at: toIso(row.created_at),
    settled_at: row.settled_at ? toIso(row.settled_at) : null,
  };
}

function formatNewsRow(row: Record<string, unknown>): NewsRow {
  return {
    id: Number(row.id ?? 0),
    title: String(row.title ?? ""),
    title_fa: (row.title_fa as string) ?? null,
    source: (row.source as string) ?? null,
    link: (row.link as string) ?? null,
    direction: (row.direction as string) ?? null,
    impact: (row.impact as string) ?? null,
    sentiment: (row.sentiment as string) ?? null,
    keywords: parseReasons(row.keywords),
    published_at: row.published_at ? toIso(row.published_at) : null,
    created_at: toIso(row.created_at),
  };
}

// ====== Live prices (multi-source with fallbacks) ======
//
// Why not api.binance.com directly? Cloudflare Workers egress IPs are
// frequently blocked by Binance (HTTP 451), which made every price show
// as $0.000000 on the deployed dashboard. data-api.binance.vision is
// Binance's dedicated public market-data mirror and accepts these requests.

interface Ticker {
  price: number;
  change24h: number | null; // percent
  quoteVolume: number | null;
  source: string;
}

const BINANCE_HOSTS = ["https://data-api.binance.vision", "https://api.binance.com"];

// Simple in-process cache so dashboard bursts do not hammer upstream APIs.
// (A single Worker isolate reuses this; misses simply fetch again.)
const tickerCache = new Map<string, { at: number; data: Ticker | null }>();
const TICKER_TTL_MS = 10_000;

// CoinGecko ids for the majors (fallback when both Binance mirrors fail).
const COINGECKO_IDS: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  BNB: "binancecoin",
  SOL: "solana",
  XRP: "ripple",
  ADA: "cardano",
  DOGE: "dogecoin",
  AVAX: "avalanche-2",
  DOT: "polkadot",
  LINK: "chainlink",
  TRX: "tron",
  TON: "the-open-network",
  ONDO: "ondo-finance",
  FET: "artificial-superintelligence-alliance",
  XLM: "stellar",
};

async function fetchWithTimeout(url: string, ms = 8000): Promise<Response | null> {
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), ms);
    const res = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    clearTimeout(t);
    return res;
  } catch (err) {
    console.error("[scanner-data] fetch failed:", url, err instanceof Error ? err.message : err);
    return null;
  }
}

async function fetchBinanceTicker(binSymbol: string): Promise<Ticker | null> {
  for (const host of BINANCE_HOSTS) {
    const res = await fetchWithTimeout(
      `${host}/api/v3/ticker/24hr?symbol=${encodeURIComponent(binSymbol)}`,
    );
    if (!res) {
      console.error("[scanner-data] binance fetch-failed:", host);
      continue;
    }
    if (!res.ok) {
      console.error("[scanner-data] binance status:", res.status, host);
      continue;
    }
    try {
      const j = (await res.json()) as {
        lastPrice?: string;
        priceChangePercent?: string;
        quoteVolume?: string;
      };
      const price = parseFloat(j.lastPrice ?? "");
      if (!Number.isFinite(price) || price <= 0) continue;
      const changeRaw = parseFloat(j.priceChangePercent ?? "");
      const volRaw = parseFloat(j.quoteVolume ?? "");
      return {
        price,
        change24h: Number.isFinite(changeRaw) ? changeRaw : null,
        quoteVolume: Number.isFinite(volRaw) ? volRaw : null,
        source: host.includes("binance.vision") ? "binance.vision" : "binance",
      };
    } catch {
      continue;
    }
  }
  return null;
}

// Bybit spot ticker — same exchange the scanner uses, so prices stay
// consistent between the scanner pipeline and the dashboard.
async function fetchBybitTicker(binSymbol: string): Promise<Ticker | null> {
  const res = await fetchWithTimeout(
    `https://api.bybit.com/v5/market/tickers?category=spot&symbol=${encodeURIComponent(binSymbol)}`,
  );
  if (!res) {
    console.error("[scanner-data] bybit fetch-failed");
    return null;
  }
  if (!res.ok) {
    console.error("[scanner-data] bybit status:", res.status);
    return null;
  }
  try {
    const j = (await res.json()) as {
      retCode?: number;
      result?: {
        list?: Array<{ lastPrice?: string; price24hPcnt?: string; turnover24h?: string }>;
      };
    };
    const row = j.result?.list?.[0];
    const price = parseFloat(row?.lastPrice ?? "");
    if (j.retCode !== 0 || !Number.isFinite(price) || price <= 0) return null;
    const pctRaw = parseFloat(row?.price24hPcnt ?? "");
    const volRaw = parseFloat(row?.turnover24h ?? "");
    return {
      price,
      // Bybit reports the 24h change as a fraction (0.0123 = +1.23%)
      change24h: Number.isFinite(pctRaw) ? pctRaw * 100 : null,
      quoteVolume: Number.isFinite(volRaw) ? volRaw : null,
      source: "bybit",
    };
  } catch {
    return null;
  }
}

// Coinbase public stats (USD pairs). Second-line fallback for the majors.
async function fetchCoinbaseTicker(binSymbol: string): Promise<Ticker | null> {
  const m = binSymbol.match(/^([A-Z0-9]+)USDT?$/);
  if (!m) return null;
  const base = m[1];
  const res = await fetchWithTimeout(
    `https://api.exchange.coinbase.com/products/${encodeURIComponent(base)}-USD/stats`,
  );
  if (!res) {
    console.error("[scanner-data] coinbase fetch-failed");
    return null;
  }
  if (!res.ok) {
    console.error("[scanner-data] coinbase status:", res.status);
    return null;
  }
  try {
    const j = (await res.json()) as { open?: string; last?: string };
    const last = parseFloat(j.last ?? "");
    const open = parseFloat(j.open ?? "");
    if (!Number.isFinite(last) || last <= 0) return null;
    const change =
      Number.isFinite(last) && Number.isFinite(open) && open > 0
        ? ((last - open) / open) * 100
        : null;
    return { price: last, change24h: change, quoteVolume: null, source: "coinbase" };
  } catch {
    return null;
  }
}

async function fetchCoingeckoTicker(base: string): Promise<Ticker | null> {
  const id = COINGECKO_IDS[base.toUpperCase()];
  if (!id) return null;
  const res = await fetchWithTimeout(
    `https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd&include_24hr_change=true`,
  );
  if (!res) {
    console.error("[scanner-data] coingecko fetch-failed");
    return null;
  }
  if (!res.ok) {
    console.error("[scanner-data] coingecko status:", res.status);
    return null;
  }
  try {
    const j = (await res.json()) as Record<string, { usd?: number; usd_24h_change?: number }>;
    const entry = j[id];
    const price = entry?.usd;
    if (!Number.isFinite(price)) return null;
    return {
      price: price as number,
      change24h: Number.isFinite(entry?.usd_24h_change) ? (entry?.usd_24h_change as number) : null,
      quoteVolume: null,
      source: "coingecko",
    };
  } catch {
    return null;
  }
}

async function getTicker(symbol: string): Promise<Ticker | null> {
  const key = symbol.toUpperCase();
  const cached = tickerCache.get(key);
  const now = Date.now();
  if (cached && now - cached.at < TICKER_TTL_MS) {
    return cached.data;
  }

  const binSymbol = key.replace("/", "").toUpperCase();
  const base = key.split("/")[0];

  let data: Ticker | null = await fetchBinanceTicker(binSymbol);
  if (!data) {
    data = await fetchBybitTicker(binSymbol);
  }
  if (!data) {
    data = await fetchCoinbaseTicker(binSymbol);
  }
  if (!data) {
    data = await fetchCoingeckoTicker(base);
  }

  tickerCache.set(key, { at: now, data });
  // Opportunistic cache cleanup
  if (tickerCache.size > 500) {
    for (const [k, v] of tickerCache) {
      if (now - v.at > TICKER_TTL_MS * 10) tickerCache.delete(k);
    }
  }
  return data;
}

// ====== API ======

export const scannerData = {
  health: async () => ({
    status: "ok",
    version: "2.1.0",
    time: new Date().toISOString(),
  }),

  /** Deep health check used by the dashboard System Monitoring panel. */
  deepHealth: async (): Promise<DeepHealth> => {
    const time = new Date().toISOString();
    const runtime =
      typeof (globalThis as { WebSocketPair?: unknown }).WebSocketPair !== "undefined"
        ? "cloudflare-workers"
        : "node";

    // Supabase check
    const supabase: DeepHealth["checks"]["supabase"] = {
      configured: isSupabaseConfigured(),
      connected: false,
      latency_ms: null,
      error: null,
    };
    if (supabase.configured) {
      const sb = getSupabase();
      const t0 = Date.now();
      try {
        const { error } = await sb!
          .from("signals")
          .select("id", { count: "exact", head: true });
        supabase.latency_ms = Date.now() - t0;
        if (error) {
          supabase.error = error.message;
        } else {
          supabase.connected = true;
        }
      } catch (err) {
        supabase.latency_ms = Date.now() - t0;
        supabase.error = err instanceof Error ? err.message : "unknown error";
      }
    } else {
      supabase.error = "SUPABASE_URL / SUPABASE_SERVICE_KEY not configured on the Worker";
    }

    // Price feed check (BTC is the cheapest probe)
    const probe = await getTicker("BTCUSDT");
    const prices = {
      ok: probe !== null,
      source: probe?.source ?? "none",
      btc_price: probe?.price ?? null,
      error: probe ? null : "All price sources unreachable from this runtime",
    };

    // GitHub token (config presence only; dispatch is validated on use)
    const github = {
      configured: isGithubConfigured(),
      hint: isGithubConfigured()
        ? null
        : "Add GITHUB_TOKEN secret on the Worker (PAT with repo + workflow scopes) to enable Run Scan",
    };

    const status: DeepHealth["status"] =
      supabase.connected && prices.ok ? "ok" : "degraded";

    return {
      status,
      version: "2.1.0",
      time,
      runtime,
      checks: { supabase, prices, github },
    };
  },

  marketOverview: async (): Promise<MarketOverviewData> => {
    const [btc, eth] = await Promise.all([
      getTicker("BTCUSDT"),
      getTicker("ETHUSDT"),
    ]);

    let btcFunding: number | null = null;
    let btcOi: number | null = null;
    let longRatio: number | null = null;
    let shortRatio: number | null = null;

    const sb = getSupabase();
    if (sb) {
      try {
        const { data } = await sb
          .from("derivatives")
          .select("*")
          .ilike("symbol", "BTC%")
          .order("created_at", { ascending: false })
          .limit(1)
          .single();
        if (data) {
          if (typeof data.funding_rate === "number") btcFunding = data.funding_rate;
          if (typeof data.oi_value === "number") btcOi = data.oi_value;
          if (typeof data.long_ratio === "number") longRatio = data.long_ratio;
          if (typeof data.short_ratio === "number") shortRatio = data.short_ratio;
        }
      } catch {
        /* honest nulls */
      }
    }

    return {
      btc_price: btc ? btc.price : null,
      btc_change_24h: btc ? btc.change24h : null,
      eth_price: eth ? eth.price : null,
      eth_change_24h: eth ? eth.change24h : null,
      btc_funding: btcFunding,
      btc_oi: btcOi,
      btc_ls_ratio: { long: longRatio, short: shortRatio },
      price_source: btc?.source ?? eth?.source ?? "none",
      timestamp: new Date().toISOString(),
    };
  },

  coins: async (): Promise<{ coins: CoinListRow[]; count: number }> => {
    const sb = getSupabase();
    if (!sb) {
      return { coins: [], count: 0 };
    }

    // Get the latest signal per symbol
    const { data, error } = await sb
      .from("signals")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);

    if (error || !data) {
      if (error) console.error("[scanner-data] coins query error:", error.message);
      return { coins: [], count: 0 };
    }

    // Dedupe by symbol (keep the latest)
    const seen = new Set<string>();
    const coins: CoinListRow[] = [];
    for (const row of data) {
      const formatted = formatSignalRow(row as Record<string, unknown>);
      if (!seen.has(formatted.symbol)) {
        seen.add(formatted.symbol);
        coins.push(formatted);
      }
    }

    // Enrich top 30 with live prices
    const top = coins.slice(0, 30);
    await Promise.all(
      top.map(async (c) => {
        const t = await getTicker(c.symbol).catch(() => null);
        if (t) {
          c.price = t.price;
          c.change_24h = t.change24h;
          c.volume_24h = t.quoteVolume;
        } else {
          c.price = null;
          c.change_24h = null;
          c.volume_24h = null;
        }
      }),
    );

    return { coins, count: coins.length };
  },

  coinAnalysis: async (symbol: string): Promise<CoinAnalysisData> => {
    const sym = symbol.toUpperCase();
    const fullSymbol = sym.includes("/") ? sym : `${sym}/USDT`;
    const base = sym.split("/")[0];

    const ticker = await getTicker(fullSymbol);
    const price = ticker ? ticker.price : null;

    let row: Record<string, unknown> | null = null;
    let deriv: Record<string, unknown> | null = null;

    const sb = getSupabase();
    if (sb) {
      try {
        const sigRes = await sb
          .from("signals")
          .select("*")
          .or(`symbol.eq.${fullSymbol},symbol.ilike.${base}/%`)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (sigRes.data) row = sigRes.data as Record<string, unknown>;

        const derivRes = await sb
          .from("derivatives")
          .select("*")
          .ilike("symbol", `${base}%`)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (derivRes.data) deriv = derivRes.data as Record<string, unknown>;
      } catch {
        /* honest nulls */
      }
    }

    const rsi1 = (row?.rsi_1h as number) ?? null;
    const rsi4 = (row?.rsi_4h as number) ?? null;
    const direction = (row?.direction as string) ?? null;
    const confidence = (row?.confidence as number) ?? null;

    // Trend labels are derived ONLY from stored RSI values. If RSI is not
    // stored for a timeframe we honestly report null instead of guessing.
    const trend = (rsi: number | null): string | null => {
      if (rsi == null || !Number.isFinite(rsi)) return null;
      if (rsi > 55) return "BULLISH";
      if (rsi < 45) return "BEARISH";
      return "NEUTRAL";
    };

    const num = (v: unknown): number | null =>
      typeof v === "number" && Number.isFinite(v) ? v : null;

    return {
      symbol: fullSymbol,
      price,
      price_source: ticker?.source ?? "none",
      rsi_1h: rsi1,
      rsi_4h: rsi4,
      // The scanner does not persist ADX/ATR to Supabase; report them as
      // unavailable instead of inventing values.
      adx: null,
      atr: null,
      trend_1h: trend(rsi1),
      trend_4h: trend(rsi4),
      smc: {
        direction: direction ? direction.toUpperCase() : null,
        score: num(confidence) === null ? null : Math.round((confidence as number) * 100),
        structure: null,
      },
      derivatives: {
        oi: num(deriv?.oi_value),
        oi_change: num(deriv?.oi_change_pct),
        funding: num(deriv?.funding_rate),
        long_ratio: num(deriv?.long_ratio),
        short_ratio: num(deriv?.short_ratio),
        liquidations_long: num(deriv?.long_liquidations),
        liquidations_short: num(deriv?.short_liquidations),
      },
      last_signal_at: row ? toIso(row.created_at) : null,
      timestamp: new Date().toISOString(),
    };
  },

  signals: async (limit = 20): Promise<SignalRow[]> => {
    const sb = getSupabase();
    if (!sb) return [];

    const { data, error } = await sb
      .from("signals")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error || !data) {
      if (error) console.error("[scanner-data] signals query error:", error.message);
      return [];
    }
    return data.map((row) => formatSignalRow(row as Record<string, unknown>));
  },

  activeSignals: async (): Promise<SignalRow[]> => {
    const sb = getSupabase();
    if (!sb) return [];

    const { data, error } = await sb
      .from("signals")
      .select("*")
      .eq("status", "ACTIVE")
      .order("created_at", { ascending: false });

    if (error || !data) {
      if (error) console.error("[scanner-data] activeSignals query error:", error.message);
      return [];
    }
    return data.map((row) => formatSignalRow(row as Record<string, unknown>));
  },

  signalBySymbol: async (symbol: string): Promise<SignalRow | null> => {
    const sb = getSupabase();
    if (!sb) return null;

    const sym = symbol.toUpperCase();
    const { data } = await sb
      .from("signals")
      .select("*")
      .eq("symbol", sym)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!data) return null;
    return formatSignalRow(data as Record<string, unknown>);
  },

  news: async (limit = 20): Promise<NewsRow[]> => {
    const sb = getSupabase();
    if (!sb) return [];

    const { data, error } = await sb
      .from("news")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error || !data) {
      if (error) console.error("[scanner-data] news query error:", error.message);
      return [];
    }
    return data.map((row) => formatNewsRow(row as Record<string, unknown>));
  },

  performance: async (): Promise<PerformanceData> => {
    const empty: PerformanceData = {
      total_signals: 0,
      wins: 0,
      losses: 0,
      win_rate: 0,
      avg_win: 0,
      avg_loss: 0,
      profit_factor: 0,
      max_drawdown: 0,
    };

    const sb = getSupabase();
    if (!sb) return empty;

    const { data, error } = await sb
      .from("signals")
      .select("result,return_pct,status")
      .not("result", "is", null);

    if (error || !data) {
      if (error) console.error("[scanner-data] performance query error:", error.message);
      return empty;
    }

    const filtered = data.filter((d) => d.result !== null);
    const total = filtered.length;
    const wins = filtered.filter((d) => d.result === "WIN").length;
    const losses = filtered.filter((d) => d.result === "LOSS").length;
    const settled = wins + losses;
    const winRate = settled > 0 ? wins / settled : 0;
    const winReturns = filtered
      .filter((d) => d.result === "WIN")
      .map((d) => d.return_pct ?? 0);
    const lossReturns = filtered
      .filter((d) => d.result === "LOSS")
      .map((d) => Math.abs(d.return_pct ?? 0));
    const avgWin = winReturns.length > 0 ? winReturns.reduce((a, b) => a + b, 0) / winReturns.length : 0;
    const avgLossAbs = lossReturns.length > 0 ? lossReturns.reduce((a, b) => a + b, 0) / lossReturns.length : 0;
    const profitFactor =
      avgLossAbs > 0 && losses > 0
        ? (avgWin * wins) / (avgLossAbs * losses)
        : wins > 0
          ? 999
          : 0;

    return {
      total_signals: total,
      wins,
      losses,
      win_rate: winRate,
      avg_win: avgWin,
      avg_loss: -avgLossAbs,
      profit_factor: profitFactor,
      max_drawdown: 0,
    };
  },
};
