"use client";

import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Trophy,
  Target,
  TrendingUp,
  TrendingDown,
  Scale,
  Percent,
  Activity,
} from "lucide-react";
import type { PerformanceStats } from "@/types";

interface PerformancePanelProps {
  stats?: PerformanceStats | null;
  loading?: boolean;
}

export function PerformancePanel({ stats, loading }: PerformancePanelProps) {
  if (loading) {
    return (
      <Card className="py-4">
        <CardHeader className="px-4 pb-2">
          <CardTitle className="text-sm">Performance</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pt-2">
          <div className="h-24 animate-pulse rounded-md bg-muted" />
        </CardContent>
      </Card>
    );
  }

  if (!stats) {
    return (
      <Card className="py-4">
        <CardHeader className="px-4 pb-2">
          <CardTitle className="text-sm">Performance</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pt-2 text-sm text-muted-foreground">
          No performance data available yet.
        </CardContent>
      </Card>
    );
  }

  const {
    total_signals,
    wins,
    losses,
    win_rate,
    avg_win,
    avg_loss,
    profit_factor,
  } = stats;

  const pf = profit_factor || 0;

  return (
    <Card className="py-4">
      <CardHeader className="px-4 pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Trophy className="size-4 text-primary" aria-hidden="true" />
          Performance Stats
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pt-2 space-y-4">
        {/* Win rate gauge */}
        <div>
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1 text-muted-foreground">
              <Percent className="size-3" aria-hidden="true" />
              Win Rate
            </span>
            <span
              className={cn(
                "font-mono text-base font-semibold tabular-nums",
                win_rate >= 50 ? "text-long" : "text-short",
              )}
            >
              {win_rate.toFixed(1)}%
            </span>
          </div>
          <Progress
            value={win_rate}
            className={cn(
              "mt-1 h-2",
              win_rate >= 50
                ? "[&>[data-slot=progress-indicator]]:bg-long"
                : "[&>[data-slot=progress-indicator]]:bg-short",
            )}
          />
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
            <span className="text-long">{wins} wins</span>
            <span className="text-short">{losses} losses</span>
          </div>
        </div>

        {/* Grid of secondary stats */}
        <div className="grid grid-cols-2 gap-3">
          <Stat
            icon={Activity}
            label="Total Signals"
            value={total_signals.toString()}
          />
          <Stat
            icon={Scale}
            label="Profit Factor"
            value={pf.toFixed(2)}
            tone={pf >= 1 ? "long" : "short"}
          />
          <Stat
            icon={TrendingUp}
            label="Avg Win"
            value={`${avg_win.toFixed(2)}%`}
            tone="long"
          />
          <Stat
            icon={TrendingDown}
            label="Avg Loss"
            value={`${avg_loss.toFixed(2)}%`}
            tone="short"
          />
        </div>

        <p className="text-[11px] text-muted-foreground">
          <Target className="mr-1 inline size-3" aria-hidden="true" />
          Based on {total_signals} settled signals.
        </p>
      </CardContent>
    </Card>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  tone = "default",
}: {
  icon: typeof Trophy;
  label: string;
  value: string;
  tone?: "default" | "long" | "short";
}) {
  const toneText =
    tone === "long" ? "text-long" : tone === "short" ? "text-short" : "text-foreground";
  return (
    <div className="rounded-md border border-border bg-secondary/40 p-2.5">
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        <Icon className={cn("size-3", toneText)} aria-hidden="true" />
      </div>
      <p className={cn("mt-1 font-mono text-sm font-semibold tabular-nums", toneText)}>
        {value}
      </p>
    </div>
  );
}
