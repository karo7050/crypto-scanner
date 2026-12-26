"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import {
  RefreshCw,
  Signal as SignalIcon,
  CircleCheckBig,
  History,
} from "lucide-react";

import { api, ApiError } from "@/lib/api";
import type { Signal, PerformanceStats } from "@/types";
import { ErrorState, EmptyState } from "@/components/common/states";
import { SignalTable } from "@/components/signals/signal-table";
import { PerformancePanel } from "@/components/signals/performance-panel";

type DirectionFilter = "ALL" | "LONG" | "SHORT";

export default function SignalsPage() {
  const [active, setActive] = useState<Signal[]>([]);
  const [recent, setRecent] = useState<Signal[]>([]);
  const [perf, setPerf] = useState<PerformanceStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dirFilter, setDirFilter] = useState<DirectionFilter>("ALL");
  const reqId = useRef(0);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    try {
      const [act, rec, p] = await Promise.all([
        api.activeSignals().catch(() => ({ signals: [] as Signal[], count: 0 })),
        api.signals(50),
        api.performance().catch(() => null),
      ]);
      if (id !== reqId.current) return;
      setActive(act.signals);
      setRecent(rec.signals);
      setPerf(p);
      setError(null);
    } catch (err) {
      if (id !== reqId.current) return;
      setError(err instanceof ApiError ? err.message : "Failed to load signals");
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

  const filterByDirection = (list: Signal[]) => {
    if (dirFilter === "ALL") return list;
    return list.filter((s) => s.direction?.toUpperCase() === dirFilter);
  };

  const activeFiltered = useMemo(
    () => filterByDirection(active),
    [active, dirFilter],
  );
  const recentFiltered = useMemo(
    () => filterByDirection(recent),
    [recent, dirFilter],
  );

  const activeLongs = active.filter((s) => s.direction?.toUpperCase() === "LONG").length;
  const activeShorts = active.filter((s) => s.direction?.toUpperCase() === "SHORT").length;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight sm:text-2xl">
            <SignalIcon className="size-5 text-primary" aria-hidden="true" />
            Signals
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Active setups, recent history and overall performance.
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

      {/* Direction filter */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs uppercase tracking-wide text-muted-foreground">
          Direction:
        </span>
        {(["ALL", "LONG", "SHORT"] as DirectionFilter[]).map((d) => (
          <Button
            key={d}
            variant={dirFilter === d ? "default" : "outline"}
            size="sm"
            onClick={() => setDirFilter(d)}
            className={cn(
              "h-8",
              d === "LONG" && dirFilter === d && "bg-long text-long-foreground",
              d === "SHORT" && dirFilter === d && "bg-short text-short-foreground",
            )}
          >
            {d}
          </Button>
        ))}
        <span className="ml-auto text-xs text-muted-foreground">
          <span className="text-long">{activeLongs}</span> longs ·{" "}
          <span className="text-short">{activeShorts}</span> shorts ·{" "}
          {active.length} active
        </span>
      </div>

      {/* Performance panel */}
      <section className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <PerformancePanel stats={perf} loading={loading} />
        </div>

        {/* Tabs */}
        <div className="lg:col-span-2">
          <Tabs defaultValue="active" className="w-full">
            <TabsList className="w-full">
              <TabsTrigger value="active" className="flex-1 gap-1.5">
                <CircleCheckBig className="size-3.5" aria-hidden="true" />
                Active
                <span className="ml-1 rounded bg-secondary px-1.5 text-[10px] text-muted-foreground">
                  {activeFiltered.length}
                </span>
              </TabsTrigger>
              <TabsTrigger value="history" className="flex-1 gap-1.5">
                <History className="size-3.5" aria-hidden="true" />
                History
                <span className="ml-1 rounded bg-secondary px-1.5 text-[10px] text-muted-foreground">
                  {recentFiltered.length}
                </span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="active">
              <Card>
                <CardHeader className="border-b px-4 py-3">
                  <CardTitle className="text-sm">Active Signals</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {loading ? (
                    <div className="space-y-2 p-4">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <Skeleton key={i} className="h-10 w-full" />
                      ))}
                    </div>
                  ) : error ? (
                    <div className="p-4">
                      <ErrorState message={error} onRetry={refresh} />
                    </div>
                  ) : activeFiltered.length === 0 ? (
                    <EmptyState
                      title="No active signals"
                      message={
                        dirFilter !== "ALL"
                          ? `No active ${dirFilter} signals right now.`
                          : "Run a scan to generate new signals."
                      }
                      className="mx-4 my-6"
                    />
                  ) : (
                    <SignalTable
                      signals={activeFiltered}
                      emptyMessage="No active signals."
                      showResult
                    />
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="history">
              <Card>
                <CardHeader className="border-b px-4 py-3">
                  <CardTitle className="text-sm">Recent Signal History</CardTitle>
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
                  ) : recentFiltered.length === 0 ? (
                    <EmptyState
                      title="No signal history"
                      message="Signals will appear here once the scanner runs."
                      className="mx-4 my-6"
                    />
                  ) : (
                    <SignalTable
                      signals={recentFiltered}
                      emptyMessage="No recent signals."
                      showResult
                    />
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </section>
    </div>
  );
}
