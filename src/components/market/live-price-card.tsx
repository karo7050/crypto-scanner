"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Bitcoin, Hexagon } from "lucide-react";
import { useLivePrices } from "@/hooks/use-live-prices";
import { formatPrice, formatPercent } from "@/lib/format";

interface LivePriceCardProps {
  symbol: "BTC" | "ETH";
  /** Initial change_24h value coming from the market overview (null = unavailable). */
  initialChange24h?: number | null;
}

/**
 * A live-updating price card for BTC or ETH.
 * Uses the WebSocket / polling hook to update the price every few seconds.
 */
export function LivePriceCard({ symbol, initialChange24h }: LivePriceCardProps) {
  const prices = useLivePrices();
  const current = symbol === "BTC" ? prices.btc : prices.eth;

  // Track previous price and flash direction using the
  // "adjusting state during render" pattern (avoids setState-in-effect).
  const [prevPrice, setPrevPrice] = useState<number | null>(current ?? null);
  const [flash, setFlash] = useState<"up" | "down" | null>(null);

  if (current !== prevPrice) {
    if (prevPrice != null && current != null && current !== prevPrice) {
      setFlash(current > prevPrice ? "up" : "down");
    }
    setPrevPrice(current ?? null);
  }

  // Clear flash after the animation completes.
  useEffect(() => {
    if (flash == null) return;
    const t = setTimeout(() => setFlash(null), 600);
    return () => clearTimeout(t);
  }, [flash]);

  // Keep a stable timeout ref for safety on unmount.
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const change = initialChange24h ?? null;
  const hasChange = change != null;
  const isUp = (change ?? 0) > 0;
  const Icon = symbol === "BTC" ? Bitcoin : Hexagon;
  const symbolColor = symbol === "BTC" ? "text-amber-400" : "text-sky-400";

  const connected = prices.connected && current != null;
  const lastUpdated = prices.lastUpdated;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-border bg-card p-4 sm:p-5 transition-colors",
        flash === "up" && "price-flash-up",
        flash === "down" && "price-flash-down",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "flex size-9 items-center justify-center rounded-lg bg-secondary",
              symbolColor,
            )}
            aria-hidden="true"
          >
            <Icon className="size-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-foreground">
              {symbol === "BTC" ? "Bitcoin" : "Ethereum"}
            </p>
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
              {symbol}/USDT
            </p>
          </div>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
            connected
              ? "bg-long text-long"
              : "bg-muted text-muted-foreground",
          )}
          aria-live="polite"
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              connected ? "bg-long animate-pulse" : "bg-muted-foreground",
            )}
          />
          {connected ? "LIVE" : "CONNECTING"}
        </span>
      </div>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="font-mono text-2xl font-semibold tabular-nums text-foreground sm:text-3xl">
            {current != null ? `$${formatPrice(current)}` : "—"}
          </p>
          <p
            className={cn(
              "mt-1 font-mono text-sm tabular-nums",
              !hasChange
                ? "text-muted-foreground"
                : isUp
                  ? "text-long"
                  : "text-short",
            )}
          >
            {formatPercent(change)}{" "}
            <span className="text-muted-foreground">24h</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
            Last update
          </p>
          <p className="font-mono text-xs text-foreground">
            {lastUpdated
              ? new Date(lastUpdated).toLocaleTimeString()
              : "—"}
          </p>
        </div>
      </div>
    </div>
  );
}
