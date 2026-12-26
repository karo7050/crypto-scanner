"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  RefreshCw,
  Activity,
  Bitcoin,
  Hexagon,
  TrendingUp,
  TrendingDown,
  Layers,
} from "lucide-react";

import { api, ApiError } from "@/lib/api";
import type { CoinAnalysis, Signal } from "@/types";
import {
  formatPrice,
  formatDateTime,
  baseSymbol,
} from "@/lib/format";
import { ErrorState } from "@/components/common/states";
import { DirectionBadge } from "@/components/common/badges";
import { IndicatorGrid } from "@/components/coin/indicator-grid";
import { SmcPanel } from "@/components/coin/smc-panel";
import { DerivativesPanel } from "@/components/coin/derivatives-panel";
import { SignalCard } from "@/components/coin/signal-card";
import { useLivePrices } from "@/hooks/use-live-prices";

function rsiTone(v: number | null | undefined) {
  if (v == null) return "default" as const;
  if (v >= 70) return "short" as const;
  if (v <= 30) return "long" as const;
  return "default" as const;
}

function adxTone(v: number | null | undefined) {
  if (v == null) return "default" as const;
  if (v >= 25) return "amber" as const;
  return "default" as const;
}

function trendTone(value?: string | null) {
  const v = (value || "").toLowerCase();
  return v.includes("up") || v.includes("bull")
    ? "text-long"
    : v.includes("down") || v.includes("bear")
      ? "text-short"
      : "text-muted-foreground";
}

function TrendDot({ value }: { value: string | null | undefined }) {
  const v = (value || "").toLowerCase();
  const up = v.includes("up") || v.includes("bull");
  const down = v.includes("down") || v.includes("bear");
  return (
    <span
      className={cn(
        "inline-block size-2 shrink-0 rounded-full",
        value == null
          ? "bg-muted-foreground/40"
          : up
            ? "bg-long"
            : down
              ? "bg-short"
              : "bg-muted-foreground",
      )}
      aria-hidden="true"
    />
  );
}

function MtfRow({
  tf,
  rsi,
  trend,
  unavailableNote,
}: {
  tf: string;
  rsi: number | null;
  trend: string | null;
  unavailableNote?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-secondary/40 px-3 py-2">
      <span className="flex items-center gap-2 text-sm font-semibold">
        <TrendDot value={trend} />
        {tf}
      </span>
      {unavailableNote ? (
        <span className="text-xs text-muted-foreground">
          Unavailable — {unavailableNote}
        </span>
      ) : (
        <span className="flex items-center gap-3 text-xs">
          <span className="text-muted-foreground">
            RSI{" "}
            <span className="font-mono font-semibold tabular-nums text-foreground">
              {rsi != null ? rsi.toFixed(1) : "—"}
            </span>
          </span>
          <span className={cn("min-w-16 text-right capitalize", trendTone(trend))}>
            {trend ? trend : "Unavailable"}
          </span>
        </span>
      )}
    </div>
  );
}

function TrendCell({ label, value }: { label: string; value?: string | null }) {
  const tone = trendTone(value);
  return (
    <div className="rounded-md border border-border bg-secondary/40 p-3">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className={cn("mt-1 text-sm font-medium capitalize", tone)}>
        {value || "Unavailable"}
      </p>
    </div>
  );
}

export default function CoinDetailPage() {
  const params = useParams<{ symbol: string }>();
  const rawSymbol = decodeURIComponent(params?.symbol || "");
  const symbol = baseSymbol(rawSymbol);

  const [analysis, setAnalysis] = useState<CoinAnalysis | null>(null);
  const [signal, setSignal] = useState<Signal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    try {
      const [a, sigs] = await Promise.all([
        api.coinAnalysis(symbol),
        api.signals(50).catch(() => ({ signals: [] as Signal[], count: 0 })),
      ]);
      if (id !== reqId.current) return;
      setAnalysis(a);
      // Find the most recent signal for this coin
      const match = sigs.signals.find(
        (s) => baseSymbol(s.symbol).toUpperCase() === symbol.toUpperCase(),
      );
      setSignal(match || null);
      setError(null);
    } catch (err) {
      if (id !== reqId.current) return;
      setError(
        err instanceof ApiError ? err.message : "Failed to load analysis",
      );
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [symbol]);

  useEffect(() => {
    if (!symbol) return;
    // Defer the initial fetch to a macrotask so the effect body stays
    // setState-free (react-hooks/set-state-in-effect).
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load, symbol]);

  // Manual refresh shows the skeleton again (event handler, not an effect).
  const refresh = () => {
    setLoading(true);
    void load();
  };

  // For BTC/ETH we can show a live price too.
  const livePrices = useLivePrices();
  const isBtc = symbol.toUpperCase() === "BTC";
  const isEth = symbol.toUpperCase() === "ETH";
  const livePrice = isBtc ? livePrices.btc : isEth ? livePrices.eth : null;

  const displayPrice =
    livePrice ?? analysis?.price ?? signal?.entry_price ?? null;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Breadcrumb */}
      <div className="flex items-center justify-between gap-3">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="-ml-2 gap-1 text-muted-foreground"
        >
          <Link href="/scanner">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to Scanner
          </Link>
        </Button>
        <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
          <RefreshCw
            className={cn("size-3.5", loading && "animate-spin")}
            aria-hidden="true"
          />
          Refresh
        </Button>
      </div>

      {/* Header */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "flex size-11 items-center justify-center rounded-xl bg-secondary",
              isBtc ? "text-amber-400" : isEth ? "text-sky-400" : "text-primary",
            )}
            aria-hidden="true"
          >
            {isBtc ? (
              <Bitcoin className="size-6" />
            ) : isEth ? (
              <Hexagon className="size-6" />
            ) : (
              <Activity className="size-6" />
            )}
          </span>
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
              {symbol}/USDT
            </h1>
            <p className="text-xs text-muted-foreground">
              Multi-timeframe technical analysis
            </p>
          </div>
        </div>

        <div className="flex flex-col items-start gap-1 sm:items-end">
          {loading ? (
            <Skeleton className="h-8 w-32" />
          ) : (
            <p className="font-mono text-2xl font-semibold tabular-nums sm:text-3xl">
              {displayPrice != null ? `$${formatPrice(displayPrice)}` : "—"}
            </p>
          )}
          <div className="flex items-center gap-2 text-xs">
            {isBtc || isEth ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
                  livePrices.connected
                    ? "bg-long text-long"
                    : "bg-muted text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    livePrices.connected ? "bg-long animate-pulse" : "bg-muted-foreground",
                  )}
                />
                {livePrices.connected ? "LIVE" : "POLLING"}
              </span>
            ) : null}
            {analysis?.trend_1h && (
              <span className="text-muted-foreground">
                1h trend:{" "}
                <span className={trendTone(analysis.trend_1h)}>
                  {analysis.trend_1h}
                </span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Body */}
      {loading ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-40 lg:col-span-2" />
          <Skeleton className="h-40" />
          <Skeleton className="h-64 lg:col-span-2" />
          <Skeleton className="h-64" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} className="mt-6 py-8" />
      ) : analysis ? (
        <div className="mt-6 space-y-4">
          {/* Indicators */}
          <section>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Technical Indicators
            </h2>
            <IndicatorGrid
              indicators={[
                {
                  label: "RSI (1h)",
                  value: analysis.rsi_1h,
                  icon: Activity,
                  hint:
                    analysis.rsi_1h == null
                      ? "Data unavailable"
                      : analysis.rsi_1h >= 70
                        ? "Overbought"
                        : analysis.rsi_1h <= 30
                          ? "Oversold"
                          : "Neutral",
                  gauge: analysis.rsi_1h,
                  tone: rsiTone(analysis.rsi_1h),
                },
                {
                  label: "RSI (4h)",
                  value: analysis.rsi_4h,
                  icon: Activity,
                  hint:
                    analysis.rsi_4h == null
                      ? "Data unavailable"
                      : "Higher timeframe",
                  gauge: analysis.rsi_4h,
                  tone: rsiTone(analysis.rsi_4h),
                },
                {
                  label: "ADX",
                  value: analysis.adx,
                  icon: TrendingUp,
                  hint:
                    analysis.adx == null
                      ? "Data unavailable"
                      : analysis.adx >= 25
                        ? "Trending"
                        : "Ranging",
                  gauge: analysis.adx == null ? null : Math.min(100, analysis.adx * 2),
                  tone: adxTone(analysis.adx),
                },
                {
                  label: "ATR",
                  value: analysis.atr,
                  icon: TrendingDown,
                  format: (v) => formatPrice(v),
                  hint: analysis.atr == null ? "Data unavailable" : "Volatility",
                },
                ...(analysis.macd
                  ? [
                      {
                        label: "MACD",
                        value: analysis.macd.macd,
                        icon: Activity,
                        format: (v: number) => v.toFixed(4),
                        hint:
                          analysis.macd.histogram >= 0
                            ? "Bullish cross"
                            : "Bearish cross",
                        tone: (analysis.macd.histogram >= 0
                          ? "long"
                          : "short") as "long" | "short",
                      },
                      {
                        label: "MACD Signal",
                        value: analysis.macd.signal,
                        icon: Activity,
                        format: (v: number) => v.toFixed(4),
                      },
                      {
                        label: "Histogram",
                        value: analysis.macd.histogram,
                        icon: Activity,
                        format: (v: number) => v.toFixed(4),
                        tone: (analysis.macd.histogram >= 0
                          ? "long"
                          : "short") as "long" | "short",
                      },
                    ]
                  : []),
              ]}
            />
          </section>

          {/* Multi-timeframe overview */}
          <section>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Multi-Timeframe
            </h2>
            <Card className="py-4">
              <CardHeader className="px-4 pb-1">
                <CardTitle className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
                  <Layers className="size-3.5 text-primary" aria-hidden="true" />
                  RSI &amp; Trend per timeframe
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pt-2 space-y-2">
                <MtfRow
                  tf="15m"
                  rsi={null}
                  trend={null}
                  unavailableNote="not collected by scanner"
                />
                <MtfRow
                  tf="1h"
                  rsi={analysis.rsi_1h}
                  trend={analysis.trend_1h}
                />
                <MtfRow
                  tf="4h"
                  rsi={analysis.rsi_4h}
                  trend={analysis.trend_4h}
                />
              </CardContent>
            </Card>
          </section>

          {/* SMC + Derivatives */}
          <section className="grid gap-4 lg:grid-cols-2">
            <SmcPanel smc={analysis.smc} />
            <DerivativesPanel data={analysis.derivatives} />
          </section>

          {/* Signal */}
          <section>
            <SignalCard signal={signal} currentPrice={displayPrice} />
          </section>

          {/* Trend summary */}
          <section className="grid gap-4 sm:grid-cols-2">
            <Card className="py-4">
              <CardHeader className="px-4 pb-1">
                <CardTitle className="text-xs uppercase tracking-wide text-muted-foreground">
                  Trend Direction
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pt-2 grid grid-cols-2 gap-3">
                <TrendCell label="1h" value={analysis.trend_1h} />
                <TrendCell label="4h" value={analysis.trend_4h} />
              </CardContent>
            </Card>
            <Card className="py-4">
              <CardHeader className="px-4 pb-1">
                <CardTitle className="text-xs uppercase tracking-wide text-muted-foreground">
                  Signal Snapshot
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pt-2 space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Direction</span>
                  {signal ? (
                    <DirectionBadge direction={signal.direction} size="default" />
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Unavailable
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Confidence</span>
                  <span className="font-mono tabular-nums">
                    {signal?.confidence != null
                      ? `${signal.confidence.toFixed(0)}%`
                      : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">R / R</span>
                  <span className="font-mono tabular-nums">
                    {signal?.risk_reward != null
                      ? `${signal.risk_reward.toFixed(2)}R`
                      : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Last signal</span>
                  <span className="font-mono text-xs tabular-nums">
                    {formatDateTime(analysis.last_signal_at ?? null)}
                  </span>
                </div>
              </CardContent>
            </Card>
          </section>
        </div>
      ) : null}

      {analysis?.timestamp && (
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Analysis snapshot {new Date(analysis.timestamp).toLocaleString()}
        </p>
      )}
    </div>
  );
}
