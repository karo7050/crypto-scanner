// ====== API client for the Crypto Intelligence Dashboard ======
// All requests go to Next.js API routes under /api/v1/* (server-side).

import type {
  CoinsResponse,
  CoinAnalysis,
  SignalsResponse,
  NewsResponse,
  PerformanceStats,
  ScanResult,
  MarketOverview,
} from "@/types";

const API_PREFIX = "/api/v1";

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** Build a relative URL handled by Next.js API routes. */
function apiUrl(path: string): string {
  return `${API_PREFIX}${path}`;
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(apiUrl(path), {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers || {}),
      },
      cache: "no-store",
    });
  } catch (err) {
    throw new ApiError(
      err instanceof Error ? err.message : "Network request failed",
      0,
    );
  }

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      // Backend error payloads may use any of these fields:
      // detail (legacy), error (scan/run, health), message, hint (guidance)
      const msg =
        data?.detail || data?.error || data?.message || detail;
      detail = data?.hint ? `${msg} — ${data.hint}` : msg;
    } catch {
      /* ignore */
    }
    throw new ApiError(detail, res.status);
  }

  return (await res.json()) as T;
}

// ---- Endpoints ----

export interface HealthCheck {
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

export const api = {
  health: () => fetchJson<HealthCheck>("/health"),

  marketOverview: () => fetchJson<MarketOverview>("/market/overview"),

  coins: () => fetchJson<CoinsResponse>("/market/coins"),

  coinAnalysis: (symbol: string) =>
    fetchJson<CoinAnalysis>(`/coins/${encodeURIComponent(symbol)}/analysis`),

  signals: (limit = 20) =>
    fetchJson<SignalsResponse>(`/signals?limit=${limit}`),

  activeSignals: () => fetchJson<SignalsResponse>("/signals/active"),

  news: (limit = 20) => fetchJson<NewsResponse>(`/news?limit=${limit}`),

  performance: () => fetchJson<PerformanceStats>("/performance"),

  runScan: () =>
    fetchJson<ScanResult>("/scan/run", { method: "POST" }),
};

export { ApiError };

/**
 * Construct a relative WebSocket URL for live price updates.
 * Falls back gracefully to polling if the connection fails.
 */
export function buildMarketWsUrl(): string {
  if (typeof window === "undefined") return "";
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/ws/market`;
};
