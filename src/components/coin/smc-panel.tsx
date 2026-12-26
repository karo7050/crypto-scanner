"use client";

import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ArrowUpRight, ArrowDownRight, Minus, GitBranch } from "lucide-react";
import type { SmcData } from "@/types";

interface SmcPanelProps {
  smc?: SmcData | null;
}

function directionMeta(direction?: string | null) {
  const v = (direction || "").toUpperCase();
  if (v === "BULLISH" || v === "LONG" || v === "UP") {
    return { label: "Bullish", tone: "text-long", Icon: ArrowUpRight, bg: "bg-long" };
  }
  if (v === "BEARISH" || v === "SHORT" || v === "DOWN") {
    return { label: "Bearish", tone: "text-short", Icon: ArrowDownRight, bg: "bg-short" };
  }
  if (!v) {
    // No data from the backend — never guess a direction.
    return { label: "Unavailable", tone: "text-muted-foreground", Icon: Minus, bg: "bg-muted" };
  }
  return { label: v, tone: "text-muted-foreground", Icon: Minus, bg: "bg-muted" };
}

export function SmcPanel({ smc }: SmcPanelProps) {
  const meta = directionMeta(smc?.direction);
  const Icon = meta.Icon;
  const score = smc?.score ?? null;
  // Score is typically in range -100..100 or 0..100; normalize for display.
  const pct =
    score != null
      ? Math.max(
          0,
          Math.min(100, Math.abs(score) > 1 ? Math.abs(score) : score * 100),
        )
      : null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <GitBranch className="size-4 text-primary" aria-hidden="true" />
          Smart Money Structure
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
              Combined Direction
            </p>
            <p className={cn("mt-1 flex items-center gap-1.5 text-lg font-semibold", meta.tone)}>
              <Icon className="size-4" aria-hidden="true" />
              {meta.label}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
              Score
            </p>
            <p className={cn("mt-1 font-mono text-lg font-semibold tabular-nums", meta.tone)}>
              {score != null ? score.toFixed(1) : "—"}
            </p>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-[10px] uppercase tracking-wide text-muted-foreground">
            <span>Bearish</span>
            <span>Neutral</span>
            <span>Bullish</span>
          </div>
          <div className="relative mt-1 h-2 w-full overflow-hidden rounded-full bg-gradient-to-r from-short via-muted to-long">
            {pct != null ? (
              <div
                className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground shadow"
                style={{ left: `${pct}%` }}
                aria-hidden="true"
              />
            ) : (
              <span className="sr-only">SMC score unavailable</span>
            )}
          </div>
          {pct == null && (
            <p className="mt-1 text-[10px] text-muted-foreground">
              Score unavailable
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <StructureCell label="BOS" value={smc?.bos} />
          <StructureCell label="CHoCH" value={smc?.choch} />
          <StructureCell label="Structure" value={smc?.structure} full />
        </div>
      </CardContent>
    </Card>
  );
}

function StructureCell({
  label,
  value,
  full,
}: {
  label: string;
  value?: string | null;
  full?: boolean;
}) {
  const meta = directionMeta(value);
  const unavailable = value == null || value === "";
  return (
    <div className={cn("rounded-md border border-border bg-secondary/40 p-3", full && "col-span-2")}>
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-sm font-medium", unavailable ? "text-muted-foreground" : meta.tone)}>
        {unavailable ? "Unavailable" : meta.label}
      </p>
    </div>
  );
}
