"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Signal as SignalIcon } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState, EmptyState } from "@/components/common/states";
import { DirectionBadge, ChangeText } from "@/components/common/badges";
import { api, ApiError } from "@/lib/api";
import type { Signal } from "@/types";
import { timeAgo, baseSymbol } from "@/lib/format";

export function RecentSignals({ limit = 5 }: { limit?: number }) {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    try {
      const data = await api.signals(limit);
      if (id !== reqId.current) return;
      setSignals(data.signals);
      setError(null);
    } catch (err) {
      if (id !== reqId.current) return;
      setError(err instanceof ApiError ? err.message : "Failed to load signals");
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [limit]);

  useEffect(() => {
    // Defer the initial fetch to a macrotask so the effect body stays
    // setState-free (react-hooks/set-state-in-effect).
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <SignalIcon className="size-4 text-primary" aria-hidden="true" />
          Recent Signals
        </CardTitle>
        <Link
          href="/signals"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          View all
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </CardHeader>
      <CardContent className="space-y-1">
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: Math.min(limit, 4) }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={load} className="py-4" />
        ) : signals.length === 0 ? (
          <EmptyState
            title="No signals yet"
            message="Run a scan to populate the signals feed."
            className="py-6"
          />
        ) : (
          signals.map((s) => (
            <Link
              key={`${s.symbol}-${s.created_at}`}
              href={`/coin/${baseSymbol(s.symbol)}`}
              className="flex items-center justify-between gap-3 rounded-md px-3 py-2 transition-colors hover:bg-accent"
            >
              <div className="flex min-w-0 items-center gap-3">
                <DirectionBadge direction={s.direction} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {baseSymbol(s.symbol)}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {s.reasons_pro
                      ? typeof s.reasons_pro === "string"
                        ? s.reasons_pro
                        : Array.isArray(s.reasons_pro)
                          ? s.reasons_pro[0]
                          : ""
                      : "—"}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-0.5">
                <span className="font-mono text-xs tabular-nums text-foreground">
                  {timeAgo(s.created_at)}
                </span>
                {typeof s.confidence === "number" && (
                  <ChangeText
                    value={s.confidence}
                    withSign={false}
                    className="text-[11px]"
                  />
                )}
              </div>
            </Link>
          ))
        )}
      </CardContent>
    </Card>
  );
}
