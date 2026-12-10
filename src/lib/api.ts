// ====== API client for the Crypto Intelligence backend (port 8000) ======
// All requests go through the Caddy gateway using the XTransformPort query
// parameter so that they are forwarded to localhost:8000.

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
const BACKEND_PORT = 8000;

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** Build a relative URL routed through the gateway to the backend port. */
function apiUrl(path: string): string {
  const sep = path.includes("?") ? "&" : "?";
  return `${API_PREFIX}${path}${sep}XTransformPort=${BACKEND_PORT}`;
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
      detail = data?.detail || data?.message || detail;
    } catch {
      /* ignore */
    }
    throw new ApiError(detail, res.status);
  }

  return (await res.json()) as T;
}

// ---- Endpoints ----

export const api = {
  health: () => fetchJson<{ status: string; version: string; time: string }>("/health"),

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
 * Construct a relative WebSocket URL routed through the gateway.
 * Falls back gracefully to polling if the connection fails.
 */
export function buildMarketWsUrl(): string {
  if (typeof window === "undefined") return "";
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/ws/market?XTransformPort=${BACKEND_PORT}`;
}
