"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  RefreshCw,
  Search,
  Radar,
} from "lucide-react";

import { api, ApiError } from "@/lib/api";
import type { CoinRow } from "@/types";
import {
  formatPrice,
  formatCompactUsd,
  baseSymbol,
} from "@/lib/format";
import { ErrorState, EmptyState } from "@/components/common/states";
import {
  DirectionBadge,
  ChangeText,
  RsiCell,
  ConfidenceBar,
} from "@/components/common/badges";

type FilterKey =
  | "all"
  | "long"
  | "short"
  | "strong-vs-btc"
  | "high-volume";

type SortKey =
  | "symbol"
  | "price"
  | "change_24h"
  | "volume_24h"
  | "rsi_1h"
  | "adx"
  | "confidence";

interface FilterDef {
  key: FilterKey;
  label: string;
  hint: string;
}

const FILTERS: FilterDef[] = [
  { key: "all", label: "All", hint: "Show every coin" },
  { key: "long", label: "Long Setup", hint: "Bullish signals" },
  { key: "short", label: "Short Setup", hint: "Bearish signals" },
  { key: "strong-vs-btc", label: "Strong vs BTC", hint: "Outperforming BTC" },
  { key: "high-volume", label: "High Volume", hint: "Above-median volume" },
];

function SortHeader({
  label,
  sort,
  sortKey,
  sortDir,
  onSort,
}: {
  label: string;
  sort?: SortKey;
  sortKey: SortKey;
  sortDir: "asc" | "desc";
  onSort: (key: SortKey) => void;
}) {
  const active = sort != null && sortKey === sort;
  return (
    <button
      type="button"
      onClick={sort ? () => onSort(sort) : undefined}
      className={cn(
        "inline-flex items-center gap-1 text-xs font-medium uppercase tracking-wide transition-colors",
        active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
      disabled={!sort}
    >
      {label}
      {sort &&
        (active ? (
          sortDir === "asc" ? (
            <ArrowUp className="size-3" />
          ) : (
            <ArrowDown className="size-3" />
          )
        ) : (
          <ArrowUpDown className="size-3 opacity-50" />
        ))}
    </button>
  );
}

export default function ScannerPage() {
  const router = useRouter();
  const [coins, setCoins] = useState<CoinRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [sortKey, setSortKey] = useState<SortKey>("confidence");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const reqId = useRef(0);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    try {
      const data = await api.coins();
      if (id !== reqId.current) return;
      setCoins(data.coins);
      setError(null);
    } catch (err) {
      if (id !== reqId.current) return;
      setError(err instanceof ApiError ? err.message : "Failed to load coins");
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

  // Derived stats for filtering
  const volumeMedian = useMemo(() => {
    const vols = coins
      .map((c) => c.volume_24h ?? 0)
      .filter((v) => v > 0)
      .sort((a, b) => a - b);
    if (vols.length === 0) return 0;
    const mid = Math.floor(vols.length / 2);
    return vols.length % 2 === 0 ? (vols[mid - 1] + vols[mid]) / 2 : vols[mid];
  }, [coins]);

  const filtered = useMemo(() => {
    let list = [...coins];

    // Search
    if (query.trim()) {
      const q = query.trim().toUpperCase();
      list = list.filter((c) => baseSymbol(c.symbol).includes(q));
    }

    // Filter
    switch (filter) {
      case "long":
        list = list.filter((c) => c.direction?.toUpperCase() === "LONG");
        break;
      case "short":
        list = list.filter((c) => c.direction?.toUpperCase() === "SHORT");
        break;
      case "strong-vs-btc":
        list = list.filter(
          (c) =>
            typeof c.vs_btc === "number" ? c.vs_btc > 0 :
            typeof c.change_24h === "number" ? c.change_24h > 0 : false,
        );
        break;
      case "high-volume":
        list = list.filter(
          (c) => (c.volume_24h ?? 0) > 0 && (c.volume_24h ?? 0) >= volumeMedian,
        );
        break;
      default:
        break;
    }

    // Sort (missing values sort as 0 and render as "—")
    const getVal = (c: CoinRow): number => {
      switch (sortKey) {
        case "symbol":
          return baseSymbol(c.symbol).charCodeAt(0);
        case "price":
          return c.price ?? c.entry_price ?? 0;
        case "change_24h":
          return c.change_24h ?? 0;
        case "volume_24h":
          return c.volume_24h ?? 0;
        case "rsi_1h":
          return c.rsi_1h ?? 0;
        case "adx":
          return c.adx ?? 0;
        case "confidence":
          return c.confidence ?? 0;
        default:
          return 0;
      }
    };

    list.sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      if (sortKey === "symbol") {
        const r = baseSymbol(a.symbol).localeCompare(baseSymbol(b.symbol));
        return sortDir === "asc" ? r : -r;
      }
      return sortDir === "asc" ? av - bv : bv - av;
    });

    return list;
  }, [coins, query, filter, sortKey, sortDir, volumeMedian]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const stats = useMemo(() => {
    const longs = coins.filter((c) => c.direction?.toUpperCase() === "LONG").length;
    const shorts = coins.filter((c) => c.direction?.toUpperCase() === "SHORT").length;
    const avgConf =
      coins.length > 0
        ? coins.reduce((s, c) => s + (c.confidence ?? 0), 0) / coins.length
        : 0;
    return { total: coins.length, longs, shorts, avgConf };
  }, [coins]);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight sm:text-2xl">
            <Radar className="size-5 text-primary" aria-hidden="true" />
            Coin Scanner
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Multi-timeframe technical scan across the top market-cap universe.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
          <RefreshCw
            className={cn("size-3.5", loading && "animate-spin")}
            aria-hidden="true"
          />
          Refresh
        </Button>
      </div>

      {/* Stat row */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="py-3">
          <CardContent className="px-4 py-1">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Total</p>
            <p className="font-mono text-lg font-semibold tabular-nums">{stats.total}</p>
          </CardContent>
        </Card>
        <Card className="py-3">
          <CardContent className="px-4 py-1">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Longs</p>
            <p className="font-mono text-lg font-semibold tabular-nums text-long">{stats.longs}</p>
          </CardContent>
        </Card>
        <Card className="py-3">
          <CardContent className="px-4 py-1">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Shorts</p>
            <p className="font-mono text-lg font-semibold tabular-nums text-short">{stats.shorts}</p>
          </CardContent>
        </Card>
        <Card className="py-3">
          <CardContent className="px-4 py-1">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Avg Conf.</p>
            <p className="font-mono text-lg font-semibold tabular-nums">
              {stats.avgConf.toFixed(0)}%
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Controls */}
      <Card className="mt-4">
        <CardHeader className="gap-3 border-b px-4 py-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-sm">Filters</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search
                className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search symbol…"
                className="h-9 pl-8"
                aria-label="Search coins by symbol"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => (
              <Button
                key={f.key}
                variant={filter === f.key ? "default" : "outline"}
                size="sm"
                onClick={() => setFilter(f.key)}
                title={f.hint}
                className="h-8"
              >
                {f.label}
              </Button>
            ))}
            <span className="ml-auto text-xs text-muted-foreground">
              {filtered.length} of {coins.length} coins
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : error ? (
            <div className="p-4">
              <ErrorState message={error} onRetry={refresh} />
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No matching coins"
              message="Try adjusting your filter or search query."
              className="mx-4 my-6"
              icon={<Radar className="size-6" />}
            />
          ) : (
            <div className="max-h-[70vh] overflow-y-auto custom-scroll">
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-card">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[120px]">
                      <SortHeader label="Symbol" sort="symbol" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
                    </TableHead>
                    <TableHead className="text-right">
                      <SortHeader label="Price" sort="price" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
                    </TableHead>
                    <TableHead className="text-right">
                      <SortHeader label="24h %" sort="change_24h" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
                    </TableHead>
                    <TableHead className="text-right hidden md:table-cell">
                      <SortHeader label="Volume" sort="volume_24h" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
                    </TableHead>
                    <TableHead className="text-right">
                      <SortHeader label="RSI" sort="rsi_1h" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
                    </TableHead>
                    <TableHead className="text-right hidden sm:table-cell">
                      <SortHeader label="ADX" sort="adx" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
                    </TableHead>
                    <TableHead>Signal</TableHead>
                    <TableHead className="text-right">
                      <SortHeader label="Conf." sort="confidence" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((coin) => {
                    const sym = baseSymbol(coin.symbol);
                    const price = coin.price ?? coin.entry_price ?? null;
                    const href = `/coin/${encodeURIComponent(sym)}`;
                    return (
                      <TableRow
                        key={`${coin.symbol}-${coin.created_at}`}
                        className="cursor-pointer"
                        onClick={() => router.push(href)}
                      >
                        <TableCell className="font-medium">
                          <Link
                            href={href}
                            onClick={(e) => e.stopPropagation()}
                            className="hover:underline"
                          >
                            {sym}
                          </Link>
                          {coin.signal_strength && (
                            <span className="ml-1 text-[10px] text-muted-foreground">
                              {coin.signal_strength}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {price != null ? `$${formatPrice(price)}` : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <ChangeText value={coin.change_24h} />
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums hidden md:table-cell">
                          {formatCompactUsd(coin.volume_24h)}
                        </TableCell>
                        <TableCell className="text-right">
                          <RsiCell value={coin.rsi_1h} />
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums hidden sm:table-cell">
                          {coin.adx != null ? coin.adx.toFixed(1) : "—"}
                        </TableCell>
                        <TableCell>
                          <DirectionBadge direction={coin.direction} />
                        </TableCell>
                        <TableCell className="text-right">
                          <ConfidenceBar value={coin.confidence} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="mt-3 text-center text-xs text-muted-foreground">
        Click any row to view the full multi-timeframe analysis for that coin.
      </p>
    </div>
  );
}
