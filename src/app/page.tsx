"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Gauge,
  Layers,
  Percent,
  Activity,
  Play,
} from "lucide-react";

import { api, ApiError } from "@/lib/api";
import type { MarketOverview, ScanResult } from "@/types";
import {
  formatPercent,
  formatCompactUsd,
  formatFunding,
  formatRatio,
  formatDateTime,
  timeAgo,
  signTone,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { ErrorState } from "@/components/common/states";
import { LivePriceCard } from "@/components/market/live-price-card";
import { StatCard } from "@/components/market/stat-card";
import { FearGreed } from "@/components/market/fear-greed";
import { NewsTicker } from "@/components/market/news-ticker";
import { RecentSignals } from "@/components/market/recent-signals";
import { SystemMonitor } from "@/components/market/system-monitor";
import { toast } from "sonner";

export default function DashboardPage() {
  const [overview, setOverview] = useState<MarketOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const reqId = useRef(0);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    try {
      const data = await api.marketOverview();
      if (id !== reqId.current) return;
      setOverview(data);
      setError(null);
    } catch (err) {
      if (id !== reqId.current) return;
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to load market overview",
      );
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, []);

  // Manual refresh shows the skeleton again (event handler, not an effect).
  const refresh = () => {
    setLoading(true);
    void load();
  };

  useEffect(() => {
    // Defer the initial fetch to a macrotask so the effect body stays
    // setState-free (react-hooks/set-state-in-effect).
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  const handleScan = async () => {
    if (scanning) return;
    setScanning(true);
    try {
      const result = await api.runScan();
      setScanResult(result);
      if (result.status === "triggered") {
        toast.success(
          result.message ??
            `Scan triggered: ${result.total} coins, ${result.longs} long / ${result.shorts} short`,
        );
      } else if (result.status === "not_configured") {
        toast.warning("Scan trigger not configured", {
          description: result.hint ?? undefined,
        });
      } else if (result.status === "auth_error") {
        toast.error(result.error ?? "Scan dispatch rejected", {
          description: result.hint ?? undefined,
        });
      } else {
        toast.error(
          result.error ?? `Scan failed with status "${result.status}"`,
        );
      }
      // Refresh overview + signals after the scan
      await load();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Scan failed";
      toast.error(msg);
    } finally {
      setScanning(false);
    }
  };

  // Null-safe metric values (backend may send null when a source is down).
  const btcChange = overview?.btc_change_24h ?? null;
  const ethChange = overview?.eth_change_24h ?? null;
  const btcFunding = overview?.btc_funding ?? null;
  const btcOi = overview?.btc_oi ?? null;
  const lsLong = overview?.btc_ls_ratio?.long ?? null;
  const lsShort = overview?.btc_ls_ratio?.short ?? null;
  const lsTone =
    lsLong != null && lsShort != null
      ? lsLong >= lsShort
        ? "long"
        : "short"
      : "default";

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Page heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Market Overview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Real-time crypto market intelligence, derivatives &amp; signals.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={refresh}
            disabled={loading}
            className="gap-1.5"
          >
            <RefreshCw
              className={cn("size-3.5", loading && "animate-spin")}
              aria-hidden="true"
            />
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={handleScan}
            disabled={scanning}
            className="gap-1.5"
          >
            <Play className="size-3.5" aria-hidden="true" />
            {scanning ? "Scanning…" : "Run Scan"}
          </Button>
        </div>
      </div>

      {scanResult && (
        <div className="mt-3 rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-foreground">
          Last scan: {scanResult.total} coins ·{" "}
          <span className="text-long">{scanResult.longs} longs</span> ·{" "}
          <span className="text-short">{scanResult.shorts} shorts</span>
          {typeof scanResult.active === "number" &&
            ` · ${scanResult.active} active`}
        </div>
      )}

      {/* News ticker */}
      <div className="mt-6">
        <NewsTicker />
      </div>

      {/* Live prices */}
      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        <LivePriceCard symbol="BTC" initialChange24h={btcChange} />
        <LivePriceCard symbol="ETH" initialChange24h={ethChange} />
      </section>

      {/* Stat grid */}
      <section className="mt-4">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Market Statistics
        </h2>
        {loading ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : error ? (
          <ErrorState
            message={error}
            onRetry={refresh}
            className="py-6"
          />
        ) : overview ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard
              label="BTC Funding"
              value={formatFunding(btcFunding)}
              hint={
                btcFunding == null
                  ? "Data unavailable"
                  : "Perpetual funding rate"
              }
              icon={Percent}
              tone={signTone(btcFunding)}
            />
            <StatCard
              label="BTC Open Interest"
              value={formatCompactUsd(btcOi)}
              hint={btcOi == null ? "Data unavailable" : "Total OI value"}
              icon={Layers}
            />
            <StatCard
              label="Long / Short Ratio"
              value={formatRatio(lsLong)}
              hint={
                lsShort == null && lsLong == null
                  ? "Data unavailable"
                  : `Short ${formatRatio(lsShort)}`
              }
              icon={Gauge}
              tone={lsTone}
            />
            <StatCard
              label="BTC 24h Change"
              value={formatPercent(btcChange)}
              hint={
                btcChange == null
                  ? "Data unavailable"
                  : btcChange >= 0
                    ? "Bullish bias"
                    : "Bearish bias"
              }
              icon={
                btcChange == null
                  ? Activity
                  : btcChange >= 0
                    ? TrendingUp
                    : TrendingDown
              }
              tone={signTone(btcChange)}
            />
          </div>
        ) : null}
      </section>

      {/* Detail panels */}
      <section className="mt-6 grid gap-4 lg:grid-cols-3">
        {/* Fear & Greed spans 1 col */}
        <div className="lg:col-span-1">
          {loading ? (
            <Skeleton className="h-[180px]" />
          ) : overview ? (
            <FearGreed
              fundingRate={overview.btc_funding}
              longRatio={overview.btc_ls_ratio?.long}
              shortRatio={overview.btc_ls_ratio?.short}
            />
          ) : (
            <Skeleton className="h-[180px]" />
          )}
        </div>

        {/* Recent signals spans 2 cols */}
        <div className="lg:col-span-2">
          <RecentSignals limit={6} />
        </div>
      </section>

      {/* Market context footer */}
      {overview?.timestamp && (
        <p className="mt-6 text-center text-xs text-muted-foreground">
          <Activity className="mr-1 inline size-3" aria-hidden="true" />
          Market data updated {formatDateTime(overview.timestamp)} ·{" "}
          {timeAgo(overview.timestamp)}
        </p>
      )}

      {/* System monitoring */}
      <SystemMonitor overviewTimestamp={overview?.timestamp ?? null} />
    </div>
  );
}
