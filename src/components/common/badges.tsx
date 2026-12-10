"use client";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ArrowUpRight, ArrowDownRight, Minus } from "lucide-react";
import { isLong, isShort } from "@/types";

interface DirectionBadgeProps {
  direction?: string | null;
  className?: string;
  showIcon?: boolean;
  size?: "sm" | "default";
}

/** Color-coded badge for LONG / SHORT / NEUTRAL direction. */
export function DirectionBadge({
  direction,
  className,
  showIcon = true,
  size = "sm",
}: DirectionBadgeProps) {
  const value = (direction || "NEUTRAL").toUpperCase();
  const long = isLong(value);
  const short = isShort(value);

  const Icon = long ? ArrowUpRight : short ? ArrowDownRight : Minus;

  return (
    <Badge
      variant="outline"
      className={cn(
        "border-transparent font-semibold uppercase tracking-wide",
        size === "sm" ? "px-1.5 py-0 text-[10px]" : "px-2 py-0.5 text-xs",
        long && "bg-long text-long border-long",
        short && "bg-short text-short border-short",
        !long && !short && "bg-muted text-muted-foreground border-border",
        className,
      )}
    >
      {showIcon && <Icon className="size-3" aria-hidden="true" />}
      {value}
    </Badge>
  );
}

/** Colored text for change percentages. */
export function ChangeText({
  value,
  className,
  withSign = true,
}: {
  value: number | null | undefined;
  className?: string;
  withSign?: boolean;
}) {
  if (value == null || Number.isNaN(value)) {
    return <span className={cn("text-muted-foreground", className)}>—</span>;
  }
  const up = value > 0;
  const down = value < 0;
  const sign = withSign && up ? "+" : "";
  return (
    <span
      className={cn(
        "font-mono tabular-nums",
        up && "text-long",
        down && "text-short",
        !up && !down && "text-muted-foreground",
        className,
      )}
    >
      {sign}
      {value.toFixed(2)}%
    </span>
  );
}

/** A small RSI value cell that hints at overbought/oversold zones. */
export function RsiCell({ value }: { value: number | null | undefined }) {
  if (value == null || Number.isNaN(value)) {
    return <span className="text-muted-foreground">—</span>;
  }
  const overbought = value >= 70;
  const oversold = value <= 30;
  return (
    <span
      className={cn(
        "font-mono tabular-nums",
        overbought && "text-short",
        oversold && "text-long",
        !overbought && !oversold && "text-foreground",
      )}
      title={
        overbought
          ? "Overbought zone"
          : oversold
            ? "Oversold zone"
            : "Neutral"
      }
    >
      {value.toFixed(1)}
    </span>
  );
}

/** Confidence pill (0-100). */
export function ConfidenceBar({
  value,
  className,
}: {
  value: number | null | undefined;
  className?: string;
}) {
  const v = Math.max(0, Math.min(100, value ?? 0));
  const tone =
    v >= 70 ? "bg-long" : v >= 40 ? "bg-amber-500/30" : "bg-short";
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="relative h-1.5 w-16 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("absolute inset-y-0 left-0 rounded-full", tone)}
          style={{ width: `${v}%` }}
        />
      </div>
      <span className="font-mono text-xs tabular-nums text-muted-foreground">
        {v.toFixed(0)}%
      </span>
    </div>
  );
}
