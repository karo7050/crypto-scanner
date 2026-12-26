// ====== Shared TypeScript types for Crypto Intelligence Dashboard ======

export interface MarketOverview {
  btc_price: number | null;
  btc_change_24h: number | null;
  eth_price: number | null;
  eth_change_24h: number | null;
  btc_funding: number | null;
  btc_oi: number | null;
  btc_ls_ratio: {
    long: number | null;
    short: number | null;
  };
  price_source?: string;
  timestamp?: string;
}

export interface CoinRow {
  symbol: string;
  direction: string; // "LONG" | "SHORT" | "NEUTRAL"
  entry_price: number | null;
  stop_loss: number | null;
  target_1: number | null;
  target_2: number | null;
  target_3: number | null;
  risk_reward: number | null;
  confidence: number | null;
  signal_strength: string | null;
  rsi_1h: number | null;
  rsi_4h: number | null;
  status: string;
  created_at: string;
  // Optional enriched fields that may be returned by the backend
  price?: number;
  change_24h?: number;
  volume_24h?: number;
  adx?: number;
  long_score?: number;
  short_score?: number;
  vs_btc?: number;
}

export interface CoinsResponse {
  coins: CoinRow[];
  count: number;
}

export interface DerivativesData {
  oi: number | null;
  oi_change: number | null;
  funding: number | null;
  long_ratio: number | null;
  short_ratio: number | null;
  liquidations_long: number | null;
  liquidations_short: number | null;
}

export interface SmcData {
  direction: string | null;
  score: number | null;
  bos?: string | null;
  choch?: string | null;
  structure?: string | null;
}

export interface CoinAnalysis {
  symbol: string;
  price: number | null;
  price_source?: string;
  rsi_1h: number | null;
  rsi_4h: number | null;
  adx: number | null;
  atr: number | null;
  trend_1h: string | null;
  trend_4h: string | null;
  macd?: {
    macd: number;
    signal: number;
    histogram: number;
  };
  smc: SmcData;
  derivatives: DerivativesData;
  last_signal_at?: string | null;
  timestamp?: string;
}

export interface Signal {
  id?: number;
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
  reasons_pro: string | string[] | null;
  reasons_con: string | string[] | null;
  brain_reasoning: string | null;
  status: string;
  result?: string | null;
  return_pct?: number | null;
  created_at: string;
  settled_at?: string | null;
}

export interface SignalsResponse {
  signals: Signal[];
  count: number;
}

export interface NewsItem {
  id?: number;
  title: string;
  title_fa: string | null;
  source: string | null;
  link: string | null;
  direction: string | null; // "bullish" | "bearish" | "neutral"
  impact: string | null; // "HIGH" | "MEDIUM" | "LOW"
  sentiment: string | null;
  keywords: string | string[] | null;
  published_at: string | null;
  created_at: string;
}

export interface NewsResponse {
  news: NewsItem[];
  count: number;
}

export interface PerformanceStats {
  total_signals: number;
  wins: number;
  losses: number;
  win_rate: number;
  avg_win: number;
  avg_loss: number;
  profit_factor: number;
  max_drawdown?: number;
}

export interface ScanResult {
  status: string;
  total: number;
  longs: number;
  shorts: number;
  active?: number;
  message?: string;
  error?: string;
  hint?: string;
  workflow_url?: string;
}

export interface LivePriceMessage {
  btc: number;
  eth: number;
  timestamp?: string;
}

export type Direction = "LONG" | "SHORT" | "NEUTRAL";

export const isLong = (d?: string | null) =>
  !!d && d.toUpperCase() === "LONG";

export const isShort = (d?: string | null) =>
  !!d && d.toUpperCase() === "SHORT";
