"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Activity,
  Clock,
  Database,
  Github,
  LineChart,
  RefreshCw,
  Server,
} from "lucide-react";
import { api, ApiError, type HealthCheck } from "@/lib/api";
import { formatDateTime, timeAgo } from "@/lib/format";
import { ErrorState } from "@/components/common/states";

type SystemStatus = "ok" | "warn" | "error";

interface StatusCardData {
  key: string;
  label: string;
  icon: typeof Server;
  status: SystemStatus;
  value: string;
  hint?: string;
}

const DOT_CLASS: Record<SystemStatus, string> = {
  ok: "bg-primary",
  warn: "bg-amber-400",
  error: "bg-destructive",
};

const VALUE_CLASS: Record<SystemStatus, string> = {
  ok: "text-long",
  warn: "text-amber-400",
  error: "text-destructive",
};

function buildCards(
  health: HealthCheck,
  overviewTimestamp?: string | null,
): StatusCardData[] {
  const c = health.checks;
  const cards: StatusCardData[] = [];

  // API — the health route itself responded, so the API is reachable.
  cards.push({
    key: "api",
    label: "API",
    icon: Server,
    status: "ok",
    value: `v${health.version.replace(/^v/, "")}`,
    hint: health.runtime,
  });

  // Database (Supabase)
  if (c.supabase.connected) {
    cards.push({
      key: "db",
      label: "Database (Supabase)",
      icon: Database,
      status: "ok",
      value: `Connected${
        c.supabase.latency_ms != null ? ` (${c.supabase.latency_ms}ms)` : ""
      }`,
    });
  } else if (c.supabase.configured) {
    cards.push({
      key: "db",
      label: "Database (Supabase)",
      icon: Database,
      status: "error",
      value: "Connection failed",
      hint:
        c.supabase.error ??
        "Supabase is configured but the connection check failed.",
    });
  } else {
    cards.push({
      key: "db",
      label: "Database (Supabase)",
      icon: Database,
      status: "warn",
      value: "Not configured",
      hint: "Set SUPABASE_URL / SUPABASE_SERVICE_KEY on the Worker",
    });
  }

  // Price feed
  cards.push({
    key: "prices",
    label: "Price Feed",
    icon: LineChart,
    status: c.prices.ok ? "ok" : "error",
    value: c.prices.ok ? `Live via ${c.prices.source}` : "Unreachable",
    hint: c.prices.ok ? undefined : (c.prices.error ?? "Price sources unreachable"),
  });

  // Scan trigger (GitHub)
  cards.push({
    key: "github",
    label: "Scan Trigger (GitHub)",
    icon: Github,
    status: c.github.configured ? "ok" : "warn",
    value: c.github.configured ? "Ready" : "GITHUB_TOKEN not set",
    hint: c.github.configured ? undefined : "GITHUB_TOKEN not set on Worker",
  });

  // Last market data update
  cards.push({
    key: "last-update",
    label: "Last Update",
    icon: Clock,
    status: overviewTimestamp ? "ok" : "warn",
    value: overviewTimestamp ? formatDateTime(overviewTimestamp) : "—",
    hint: overviewTimestamp
      ? `Refreshed ${timeAgo(overviewTimestamp)}`
      : "No market data received yet",
  });

  return cards;
}

interface SystemMonitorProps {
  /** Timestamp of the last market overview payload (may be null). */
  overviewTimestamp?: string | null;
}

/**
 * System Monitoring section: polls /api/v1/health every 60 seconds and
 * renders an honest status grid for each subsystem.
 */
export function SystemMonitor({ overviewTimestamp }: SystemMonitorProps) {
  const [health, setHealth] = useState<HealthCheck | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    try {
      const data = await api.health();
      if (!mountedRef.current) return;
      setHealth(data);
      setError(null);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to load system health",
      );
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    // Defer the first poll to a macrotask so the effect body stays
    // setState-free (react-hooks/set-state-in-effect).
    const first = setTimeout(() => void load(), 0);
    const t = setInterval(() => void load(), 60_000);
    return () => {
      mountedRef.current = false;
      clearTimeout(first);
      clearInterval(t);
    };
  }, [load]);

  const refresh = () => {
    setPending(true);
    void load().finally(() => {
      if (mountedRef.current) setPending(false);
    });
  };

  const cards = health ? buildCards(health, overviewTimestamp) : [];
  const degraded = health?.status === "degraded";

  return (
    <section id="system" className="mt-8 scroll-mt-16" aria-label="System monitoring">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <Activity className="size-4 text-primary" aria-hidden="true" />
            System Monitoring
          </h2>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
            {health ? (
              <>
                <span
                  className={cn(
                    "inline-flex size-2 rounded-full",
                    degraded ? "bg-amber-400" : "bg-primary",
                    "animate-pulse",
                  )}
                  aria-hidden="true"
                />
                {degraded
                  ? "Degraded — some checks need attention."
                  : "All systems operational."}
              </>
            ) : (
              "Checking platform health…"
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {health && (
            <span className="text-xs text-muted-foreground">
              Health checked {formatDateTime(health.time)} · auto-refresh 60s
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={refresh}
            disabled={pending}
            className="gap-1.5"
          >
            <RefreshCw
              className={cn("size-3.5", pending && "animate-spin")}
              aria-hidden="true"
            />
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : error && !health ? (
        <div className="mt-4">
          <ErrorState message={error} onRetry={refresh} className="py-6" />
        </div>
      ) : (
        <>
          {error && health && (
            <p
              className="mt-3 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              role="alert"
            >
              Last health poll failed: {error}
            </p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-5">
            {cards.map((card) => {
              const Icon = card.icon;
              // "Last update" always reads as plain text, never colored.
              const valueClass =
                card.key === "last-update"
                  ? "text-foreground"
                  : VALUE_CLASS[card.status];
              return (
                <div
                  key={card.key}
                  className="flex min-h-28 flex-col justify-between rounded-xl border border-border bg-card p-4 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <span
                        className={cn(
                          "size-2 shrink-0 rounded-full",
                          DOT_CLASS[card.status],
                        )}
                        aria-hidden="true"
                      />
                      {card.label}
                    </span>
                    <Icon
                      className="size-3.5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-3">
                    <p
                      className={cn(
                        "font-mono text-sm font-semibold tabular-nums",
                        valueClass,
                      )}
                    >
                      {card.value}
                    </p>
                    {card.hint && (
                      <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                        {card.hint}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
