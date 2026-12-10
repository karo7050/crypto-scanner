"use client";

import { useEffect, useRef, useState } from "react";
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
} from "lucide-react";

import { api, ApiError } from "@/lib/api";
import type { CoinAnalysis, Signal } from "@/types";
import {
  formatPrice,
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

export default function CoinDetailPage() {
  const params = useParams<{ symbol: string }>();
  const rawSymbol = decodeURIComponent(params?.symbol || "");
  const symbol = baseSymbol(rawSymbol);

  const [analysis, setAnalysis] = useState<CoinAnalysis | null>(null);
  const [signal, setSignal] = useState<Signal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);

  const load = async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError(null);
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
    } catch (err) {
      if (id !== reqId.current) return;
      setError(err instanceof ApiError ? err.message : "Failed to load analysis");
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (!symbol) return;
    void load();
  }, [symbol]);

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
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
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
                <span
                  className={cn(
                    analysis.trend_1h.toLowerCase().includes("up") ||
                      analysis.trend_1h.toLowerCase().includes("bull")
                      ? "text-long"
                      : analysis.trend_1h.toLowerCase().includes("down") ||
                          analysis.trend_1h.toLowerCase().includes("bear")
                        ? "text-short"
                        : "text-foreground",
                  )}
                >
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
        <ErrorState message={error} onRetry={load} className="mt-6 py-8" />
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
                    analysis.rsi_1h >= 70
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
                  hint: "Higher timeframe",
                  gauge: analysis.rsi_4h,
                  tone: rsiTone(analysis.rsi_4h),
                },
                {
                  label: "ADX",
                  value: analysis.adx,
                  icon: TrendingUp,
                  hint: analysis.adx >= 25 ? "Trending" : "Ranging",
                  gauge: Math.min(100, analysis.adx * 2),
                  tone: adxTone(analysis.adx),
                },
                {
                  label: "ATR",
                  value: analysis.atr,
                  icon: TrendingDown,
                  format: (v) => formatPrice(v),
                  hint: "Volatility",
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
                  <DirectionBadge direction={signal?.direction} size="default" />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Confidence</span>
                  <span className="font-mono tabular-nums">
                    {(signal?.confidence ?? 0).toFixed(0)}%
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

  function TrendCell({ label, value }: { label: string; value?: string }) {
    const v = (value || "").toLowerCase();
    const tone = v.includes("up") || v.includes("bull")
      ? "text-long"
      : v.includes("down") || v.includes("bear")
        ? "text-short"
        : "text-muted-foreground";
    return (
      <div className="rounded-md border border-border bg-secondary/40 p-3">
        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className={cn("mt-1 text-sm font-medium capitalize", tone)}>
          {value || "—"}
        </p>
      </div>
    );
  }
}
