// ====== Shared TypeScript types for Crypto Intelligence Dashboard ======

export interface MarketOverview {
  btc_price: number;
  btc_change_24h: number;
  eth_price: number;
  eth_change_24h: number;
  btc_funding: number;
  btc_oi: number;
  btc_ls_ratio: {
    long: number;
    short: number;
  };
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
  oi: number;
  oi_change: number;
  funding: number;
  long_ratio: number;
  short_ratio: number;
  liquidations_long: number;
  liquidations_short: number;
}

export interface SmcData {
  direction: string;
  score: number;
  bos?: string;
  choch?: string;
  structure?: string;
}

export interface CoinAnalysis {
  symbol: string;
  price: number;
  rsi_1h: number;
  rsi_4h: number;
  adx: number;
  atr: number;
  trend_1h: string;
  trend_4h: string;
  macd?: {
    macd: number;
    signal: number;
    histogram: number;
  };
  smc: SmcData;
  derivatives: DerivativesData;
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
