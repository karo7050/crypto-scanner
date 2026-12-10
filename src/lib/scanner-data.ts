// ====== Scanner Data Access Layer ======
// Calls a Python helper script (db_query.py) that reads the crypto_scanner
// SQLite database and fetches live prices from Binance public API.
// All functions are server-side only.

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";

const execFileAsync = promisify(execFile);

const SCRIPT_PATH = path.resolve(
  process.cwd(),
  "download/crypto_scanner/db_query.py",
);

const PYTHON_BIN = process.env.PYTHON_BIN || "python3";

async function runPython<T>(command: string, args: string[] = []): Promise<T> {
  try {
    const { stdout } = await execFileAsync(
      PYTHON_BIN,
      [SCRIPT_PATH, command, ...args],
      {
        timeout: 30000,
        maxBuffer: 10 * 1024 * 1024,
        env: { ...process.env, PYTHONUNBUFFERED: "1" },
      },
    );
    const trimmed = stdout.trim();
    if (!trimmed) {
      throw new Error(`Empty response from db_query.py ${command}`);
    }
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object" && "error" in parsed) {
      throw new Error(String(parsed.error));
    }
    return parsed as T;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`scanner-data[${command}]: ${msg}`);
  }
}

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

// ====== API ======

export const scannerData = {
  health: () =>
    runPython<{ status: string; version: string; time: string }>("health"),

  marketOverview: () =>
    runPython<MarketOverviewData>("market_overview"),

  coins: () =>
    runPython<{ coins: CoinListRow[]; count: number }>("coins"),

  coinAnalysis: (symbol: string) =>
    runPython<CoinAnalysisData>("coin_analysis", [symbol]),

  signals: (limit = 20) =>
    runPython<SignalRow[]>("signals", [String(limit)]),

  activeSignals: () => runPython<SignalRow[]>("active_signals"),

  signalBySymbol: (symbol: string) =>
    runPython<SignalRow | null>("signal_by_symbol", [symbol]),

  news: (limit = 20) => runPython<NewsRow[]>("news", [String(limit)]),

  performance: () => runPython<PerformanceData>("performance"),
};
