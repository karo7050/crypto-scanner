"use client";

import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Gauge,
  Wind,
  ChartColumn,
} from "lucide-react";

interface Indicator {
  label: string;
  value: number | null | undefined;
  /** Render helper for the value (default: number.toFixed). */
  format?: (v: number) => string;
  icon?: LucideIcon;
  hint?: string;
  /** 0..100 gauge fill if provided. */
  gauge?: number | null;
  tone?: "default" | "long" | "short" | "amber";
}

interface IndicatorGridProps {
  indicators: Indicator[];
  className?: string;
}

function toneText(tone: Indicator["tone"]) {
  switch (tone) {
    case "long":
      return "text-long";
    case "short":
      return "text-short";
    case "amber":
      return "text-amber-400";
    default:
      return "text-foreground";
  }
}

function defaultFormat(v: number) {
  return v.toFixed(2);
}

export function IndicatorGrid({ indicators, className }: IndicatorGridProps) {
  return (
    <div
      className={cn(
        "grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
        className,
      )}
    >
      {indicators.map((ind) => {
        const Icon = ind.icon ?? Activity;
        const val =
          ind.value == null || Number.isNaN(ind.value)
            ? null
            : (ind.format ?? defaultFormat)(ind.value);
        const tone = ind.tone ?? "default";
        return (
          <Card key={ind.label} className="py-4">
            <CardHeader className="px-4 pb-1">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  {ind.label}
                </CardTitle>
                <span
                  className={cn(
                    "flex size-6 items-center justify-center rounded bg-secondary",
                    toneText(tone),
                  )}
                  aria-hidden="true"
                >
                  <Icon className="size-3.5" />
                </span>
              </div>
            </CardHeader>
            <CardContent className="px-4 pt-1">
              {val != null ? (
                <p
                  className={cn(
                    "font-mono text-lg font-semibold tabular-nums",
                    toneText(tone),
                  )}
                >
                  {val}
                </p>
              ) : (
                <Badge
                  variant="outline"
                  className="border-border bg-muted font-medium text-muted-foreground"
                >
                  Unavailable
                </Badge>
              )}
              {ind.hint && (
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {ind.hint}
                </p>
              )}
              {ind.gauge != null && (
                <Progress
                  value={Math.max(0, Math.min(100, ind.gauge))}
                  className={cn(
                    "mt-2 h-1.5",
                    tone === "long" && "[&>[data-slot=progress-indicator]]:bg-long",
                    tone === "short" && "[&>[data-slot=progress-indicator]]:bg-short",
                  )}
                />
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

export { Gauge, Wind, ChartColumn };
