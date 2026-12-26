"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { api, buildMarketWsUrl } from "@/lib/api";
import type { LivePriceMessage } from "@/types";

interface LivePricesState {
  btc: number | null;
  eth: number | null;
  btcPrev: number | null;
  ethPrev: number | null;
  lastUpdated: string | null;
  connected: boolean;
  source: "ws" | "poll" | "init";
  error: string | null;
}

/**
 * Live BTC/ETH prices.
 *
 * Strategy: try a WebSocket connection to /ws/market first. If the socket
 * fails to open or errors out, fall back to polling /api/v1/market/overview
 * every 5 seconds so the UI keeps updating regardless of gateway state.
 */
export function useLivePrices(pollIntervalMs = 5000) {
  const [state, setState] = useState<LivePricesState>({
    btc: null,
    eth: null,
    btcPrev: null,
    ethPrev: null,
    lastUpdated: null,
    connected: false,
    source: "init",
    error: null,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);

  const applyPrices = useCallback(
    (btc: number | null, eth: number | null, timestamp?: string) => {
      if (!mountedRef.current) return;
      setState((prev) => ({
        ...prev,
        btcPrev: prev.btc,
        ethPrev: prev.eth,
        btc,
        eth,
        lastUpdated: timestamp ?? new Date().toISOString(),
        error: null,
      }));
    },
    [],
  );

  const startPolling = useCallback(() => {
    if (pollRef.current) return;
    if (!mountedRef.current) return;

    const tick = async () => {
      try {
        const data = await api.marketOverview();
        if (!mountedRef.current) return;
        applyPrices(data.btc_price, data.eth_price, data.timestamp);
        setState((prev) => ({
          ...prev,
          source: prev.source === "ws" ? "ws" : "poll",
          connected: true,
        }));
      } catch (err) {
        if (!mountedRef.current) return;
        setState((prev) => ({
          ...prev,
          connected: false,
          source: "poll",
          error: err instanceof Error ? err.message : "polling failed",
        }));
      }
    };

    void tick();
    pollRef.current = setInterval(tick, pollIntervalMs);
  }, [applyPrices, pollIntervalMs]);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  // Try WebSocket first, fall back to polling.
  useEffect(() => {
    mountedRef.current = true;

    let ws: WebSocket | null = null;
    let closedByUs = false;
    const wsTimeout = setTimeout(() => {
      if (ws && ws.readyState === WebSocket.CONNECTING) {
        // Socket stuck connecting — start polling in parallel.
        startPolling();
      }
    }, 3000);

    try {
      const url = buildMarketWsUrl();
      if (!url) {
        startPolling();
        return;
      }
      ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        clearTimeout(wsTimeout);
        if (!mountedRef.current) return;
        setState((prev) => ({
          ...prev,
          connected: true,
          source: "ws",
          error: null,
        }));
        stopPolling();
      };

      ws.onmessage = (event) => {
        if (!mountedRef.current) return;
        try {
          const data: LivePriceMessage = JSON.parse(event.data);
          applyPrices(data.btc, data.eth, data.timestamp);
        } catch {
          /* ignore malformed frames */
        }
      };

      ws.onerror = () => {
        if (!mountedRef.current) return;
        setState((prev) => ({
          ...prev,
          connected: false,
          source: prev.source === "ws" ? "poll" : prev.source,
          error: "websocket error",
        }));
        startPolling();
      };

      ws.onclose = () => {
        clearTimeout(wsTimeout);
        if (!mountedRef.current || closedByUs) return;
        setState((prev) => ({
          ...prev,
          connected: false,
          source: prev.source === "ws" ? "poll" : prev.source,
        }));
        startPolling();
      };
    } catch {
      clearTimeout(wsTimeout);
      startPolling();
    }

    return () => {
      mountedRef.current = false;
      clearTimeout(wsTimeout);
      closedByUs = true;
      stopPolling();
      if (ws) {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        try {
          ws.close();
        } catch {
          /* noop */
        }
      }
      wsRef.current = null;
    };
  }, [applyPrices, startPolling, stopPolling]);

  return state;
}
