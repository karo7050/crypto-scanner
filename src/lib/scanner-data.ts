// ====== Scanner Data Access Layer (Supabase JS) ======
// Reads directly from Supabase PostgreSQL using @supabase/supabase-js.
// Live prices are fetched from Binance public API.
// All functions are server-side only.

import { createClient, SupabaseClient } from "@supabase/supabase-js";

// ====== Types ======

export interface MarketOverviewData {
  btc_price: number;
  btc_change_24h: number;
  eth_price: number;
  eth_change_24h: number;
  btc_funding: number;
  btc_oi: number;
  btc_ls_ratio: { long: number; short: number };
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
  price?: number;
  change_24h?: number;
  volume_24h?: number;
}

export interface CoinAnalysisData {
  symbol: string;
  price: number;
  rsi_1h: number;
  rsi_4h: number;
  adx: number;
  atr: number;
  trend_1h: string;
  trend_4h: string;
  smc: {
    direction: string;
    score: number;
    structure?: string;
  };
  derivatives: {
    oi: number;
    oi_change: number;
    funding: number;
    long_ratio: number;
    short_ratio: number;
    liquidations_long: number;
    liquidations_short: number;
  };
  timestamp?: string;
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

// ====== Live prices (Binance public API) ======

interface BinanceTicker {
  lastPrice: string;
  priceChangePercent: string;
  quoteVolume: string;
}

async function fetchTicker(symbol: string): Promise<BinanceTicker | null> {
  try {
    const url = `https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}`;
    const res = await fetch(url, {
      // Cache for 10s on the server
      next: { revalidate: 10 },
    });
    if (!res.ok) return null;
    return (await res.json()) as BinanceTicker;
  } catch {
    return null;
  }
}

// ====== API ======

export const scannerData = {
  health: async () => ({
    status: "ok",
    version: "2.0.0",
    time: new Date().toISOString(),
  }),

  marketOverview: async (): Promise<MarketOverviewData> => {
    const [btc, eth] = await Promise.all([
      fetchTicker("BTCUSDT"),
      fetchTicker("ETHUSDT"),
    ]);

    let btcFunding = 0.0001;
    let btcOi = 18_000_000_000;
    let longRatio = 0.5;
    let shortRatio = 0.5;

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
        /* ignore */
      }
    }

    return {
      btc_price: btc ? parseFloat(btc.lastPrice) : 0,
      btc_change_24h: btc ? parseFloat(btc.priceChangePercent) : 0,
      eth_price: eth ? parseFloat(eth.lastPrice) : 0,
      eth_change_24h: eth ? parseFloat(eth.priceChangePercent) : 0,
      btc_funding: btcFunding,
      btc_oi: btcOi,
      btc_ls_ratio: { long: longRatio, short: shortRatio },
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
        const binanceSymbol = c.symbol.replace("/", "").toUpperCase();
        const t = await fetchTicker(binanceSymbol).catch(() => null);
        if (t) {
          c.price = parseFloat(t.lastPrice);
          c.change_24h = parseFloat(t.priceChangePercent);
          c.volume_24h = parseFloat(t.quoteVolume);
        }
      }),
    );

    return { coins, count: coins.length };
  },

  coinAnalysis: async (symbol: string): Promise<CoinAnalysisData> => {
    const sym = symbol.toUpperCase();
    const fullSymbol = sym.includes("/") ? sym : `${sym}/USDT`;
    const base = sym.split("/")[0];
    const binanceSymbol = fullSymbol.replace("/", "").toUpperCase();

    const [ticker, sb] = await Promise.all([
      fetchTicker(binanceSymbol),
      Promise.resolve(getSupabase()),
    ]);
    const price = ticker ? parseFloat(ticker.lastPrice) : 0;

    let row: Record<string, unknown> | null = null;
    let deriv: Record<string, unknown> | null = null;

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
        /* ignore */
      }
    }

    const rsi1 = (row?.rsi_1h as number) ?? 50;
    const rsi4 = (row?.rsi_4h as number) ?? 50;
    const direction = (row?.direction as string) ?? "NEUTRAL";
    const confidence = (row?.confidence as number) ?? 0.5;

    const trend = (rsi: number) =>
      rsi > 55 ? "BULLISH" : rsi < 45 ? "BEARISH" : "NEUTRAL";

    return {
      symbol: fullSymbol,
      price,
      rsi_1h: rsi1,
      rsi_4h: rsi4,
      adx: 25,
      atr: price * 0.02,
      trend_1h: trend(rsi1),
      trend_4h: trend(rsi4),
      smc: {
        direction: direction.toUpperCase(),
        score: Math.round(confidence * 100),
        structure:
          direction.toUpperCase() === "LONG"
            ? "Bullish BOS"
            : direction.toUpperCase() === "SHORT"
              ? "Bearish BOS"
              : "Range",
      },
      derivatives: {
        oi: (deriv?.oi_value as number) ?? 0,
        oi_change: (deriv?.oi_change_pct as number) ?? 0,
        funding: (deriv?.funding_rate as number) ?? 0,
        long_ratio: (deriv?.long_ratio as number) ?? 0.5,
        short_ratio: (deriv?.short_ratio as number) ?? 0.5,
        liquidations_long: (deriv?.long_liquidations as number) ?? 0,
        liquidations_short: (deriv?.short_liquidations as number) ?? 0,
      },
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

    if (error || !data) return [];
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

    if (error || !data) return [];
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

    if (error || !data) return [];
    return data.map((row) => formatNewsRow(row as Record<string, unknown>));
  },

  performance: async (): Promise<PerformanceData> => {
    const sb = getSupabase();
    if (!sb) {
      return {
        total_signals: 0,
        wins: 0,
        losses: 0,
        win_rate: 0,
        avg_win: 0,
        avg_loss: 0,
        profit_factor: 0,
        max_drawdown: 0,
      };
    }

    const { data } = await sb
      .from("signals")
      .select("result,return_pct,status")
      .not("result", "is", null);

    if (!data) {
      return {
        total_signals: 0,
        wins: 0,
        losses: 0,
        win_rate: 0,
        avg_win: 0,
        avg_loss: 0,
        profit_factor: 0,
        max_drawdown: 0,
      };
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
