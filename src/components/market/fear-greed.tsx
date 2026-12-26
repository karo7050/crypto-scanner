"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Flame, Frown, Smile, Meh } from "lucide-react";

/**
 * Fear & Greed indicator.
 *
 * The backend does not currently expose a Fear/Greed value, so we derive a
 * pseudo score from the BTC funding rate and long/short ratio when available.
 * This is a transparent placeholder until the backend ships an official value.
 */
interface FearGreedProps {
  fundingRate?: number | null;
  longRatio?: number | null;
  shortRatio?: number | null;
}

function computeScore(
  funding: number | null | undefined,
  longRatio: number | null | undefined,
  shortRatio: number | null | undefined,
): number {
  let score = 50;
  if (funding != null) {
    // High positive funding => greed; negative => fear
    const f = Math.max(-0.001, Math.min(0.001, funding));
    score += (f / 0.001) * 20;
  }
  if (longRatio != null && shortRatio != null && longRatio + shortRatio > 0) {
    const ratio = longRatio / (longRatio + shortRatio);
    // ratio > 0.5 => more longs => greed
    score += (ratio - 0.5) * 60;
  }
  return Math.max(0, Math.min(100, Math.round(score)));
}

const LABELS: Array<{ min: number; label: string; tone: string }> = [
  { min: 0, label: "Extreme Fear", tone: "text-short" },
  { min: 25, label: "Fear", tone: "text-short" },
  { min: 45, label: "Neutral", tone: "text-muted-foreground" },
  { min: 55, label: "Greed", tone: "text-long" },
  { min: 75, label: "Extreme Greed", tone: "text-long" },
];

function labelFor(score: number) {
  for (let i = LABELS.length - 1; i >= 0; i--) {
    if (score >= LABELS[i].min) return LABELS[i];
  }
  return LABELS[0];
}

export function FearGreed({
  fundingRate,
  longRatio,
  shortRatio,
}: FearGreedProps) {
  // Derive the score directly from props — no effect/state round-trip needed.
  const score = useMemo(
    () => computeScore(fundingRate, longRatio, shortRatio),
    [fundingRate, longRatio, shortRatio],
  );

  const meta = labelFor(score);
  const Icon =
    score >= 75 ? Smile : score >= 55 ? Smile : score >= 45 ? Meh : score >= 25 ? Frown : Flame;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between text-sm">
          <span>Fear &amp; Greed</span>
          <span className="text-xs font-normal text-muted-foreground">
            Estimated
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-2">
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-center">
            <span className={cn("flex size-12 items-center justify-center rounded-full bg-secondary", meta.tone)}>
              <Icon className="size-6" aria-hidden="true" />
            </span>
            <p className={cn("mt-2 text-2xl font-bold tabular-nums", meta.tone)}>
              {score}
            </p>
          </div>

          <div className="flex-1">
            <p className={cn("text-sm font-semibold", meta.tone)}>
              {meta.label}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Derived from BTC funding &amp; L/S ratio
            </p>
            <div className="relative mt-3 h-2 w-full overflow-hidden rounded-full bg-gradient-to-r from-short via-amber-500 to-long">
              <div
                className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground shadow"
                style={{ left: `${score}%` }}
                aria-hidden="true"
              />
            </div>
            <div className="mt-1 flex justify-between text-[10px] uppercase tracking-wide text-muted-foreground">
              <span>Fear</span>
              <span>Neutral</span>
              <span>Greed</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
