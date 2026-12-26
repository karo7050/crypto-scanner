"use client";

import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Target, ShieldAlert, TrendingUp, Trophy, Brain } from "lucide-react";
import type { Signal } from "@/types";
import { DirectionBadge } from "@/components/common/badges";
import { parseListField, formatPrice, timeAgo } from "@/lib/format";
import { isLong } from "@/types";

interface SignalCardProps {
  signal?: Signal | null;
  currentPrice?: number | null;
}

export function SignalCard({ signal, currentPrice }: SignalCardProps) {
  if (!signal) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Target className="size-4 text-primary" aria-hidden="true" />
            Active Signal
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-dashed border-border p-6 text-center">
            <p className="text-sm font-medium text-foreground">No active signal</p>
            <p className="mt-1 text-xs text-muted-foreground">
              This coin did not qualify for a directional setup in the latest
              scan.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const long = isLong(signal.direction);
  const entry = signal.entry_price;
  const stop = signal.stop_loss;
  const targets = [
    signal.target_1,
    signal.target_2,
    signal.target_3,
  ].filter((t): t is number => typeof t === "number" && t > 0);

  const pros = parseListField(signal.reasons_pro);
  const cons = parseListField(signal.reasons_con);
  const reasoning = signal.brain_reasoning;

  return (
    <Card className={cn(long ? "border-long" : "border-short")}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between gap-2 text-sm">
          <span className="flex items-center gap-2">
            <Target className="size-4 text-primary" aria-hidden="true" />
            Active Signal
          </span>
          <DirectionBadge direction={signal.direction} size="default" />
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Entry / SL / Targets grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <PriceCell
            label="Entry"
            icon={TrendingUp}
            value={entry}
            tone={long ? "long" : "short"}
          />
          <PriceCell
            label="Stop Loss"
            icon={ShieldAlert}
            value={stop}
            tone="short"
          />
          <PriceCell
            label="Risk / Reward"
            value={
              signal.risk_reward != null
                ? `${signal.risk_reward.toFixed(2)}R`
                : null
            }
            raw
            tone="default"
          />
        </div>

        {/* Targets */}
        {targets.length > 0 && (
          <div>
            <p className="mb-1 flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
              <Trophy className="size-3" aria-hidden="true" />
              Take Profit Targets
            </p>
            <div className="grid grid-cols-3 gap-2">
              {targets.map((t, i) => {
                const dist =
                  entry && entry > 0
                    ? ((t - entry) / entry) * 100
                    : null;
                return (
                  <div
                    key={i}
                    className="rounded-md border border-long/30 bg-long p-2 text-center"
                  >
                    <p className="text-[10px] uppercase text-muted-foreground">
                      TP{i + 1}
                    </p>
                    <p className="font-mono text-sm font-semibold tabular-nums text-long">
                      ${formatPrice(t)}
                    </p>
                    {dist != null && (
                      <p className="text-[10px] text-muted-foreground">
                        {dist >= 0 ? "+" : ""}
                        {dist.toFixed(2)}%
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Current price vs entry */}
        {currentPrice != null && entry != null && entry > 0 && (
          <div className="rounded-md border border-border bg-secondary/40 p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Current vs Entry</span>
              <span
                className={cn(
                  "font-mono font-semibold tabular-nums",
                  long
                    ? currentPrice >= entry
                      ? "text-long"
                      : "text-short"
                    : currentPrice <= entry
                      ? "text-long"
                      : "text-short",
                )}
              >
                {(((currentPrice - entry) / entry) * 100).toFixed(2)}%
              </span>
            </div>
            <p className="mt-1 text-muted-foreground">
              Entry ${formatPrice(entry)} · Last ${formatPrice(currentPrice)}
            </p>
          </div>
        )}

        {/* Confidence + age */}
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">
            Confidence{" "}
            <span className="font-mono font-semibold text-foreground">
              {(signal.confidence ?? 0).toFixed(0)}%
            </span>
          </span>
          <span className="text-muted-foreground">
            {signal.signal_strength && (
              <span className="mr-2 rounded bg-secondary px-1.5 py-0.5 text-[10px] uppercase">
                {signal.signal_strength}
              </span>
            )}
            {timeAgo(signal.created_at)}
          </span>
        </div>

        {/* Reasoning */}
        {(reasoning || pros.length > 0 || cons.length > 0) && (
          <div className="rounded-md border border-border bg-background/40 p-3">
            <p className="mb-2 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <Brain className="size-3" aria-hidden="true" />
              Signal Reasoning
            </p>
            {reasoning && (
              <p className="mb-3 text-xs leading-relaxed text-foreground/90">
                {reasoning}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {pros.length > 0 && (
                <ReasonList
                  title="Bullish factors"
                  items={pros}
                  tone="long"
                />
              )}
              {cons.length > 0 && (
                <ReasonList
                  title="Bearish factors"
                  items={cons}
                  tone="short"
                />
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PriceCell({
  label,
  icon: Icon,
  value,
  tone = "default",
  raw = false,
}: {
  label: string;
  icon?: typeof Target;
  /** USD price number, or a pre-formatted string when `raw` is set. */
  value: number | string | null | undefined;
  tone?: "default" | "long" | "short";
  /** Render the value as-is instead of formatting it as USD. */
  raw?: boolean;
}) {
  const toneText =
    tone === "long" ? "text-long" : tone === "short" ? "text-short" : "text-foreground";
  return (
    <div className="rounded-md border border-border bg-secondary/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        {Icon && <Icon className={cn("size-3.5", toneText)} aria-hidden="true" />}
      </div>
      <p className={cn("mt-1 font-mono text-sm font-semibold tabular-nums", toneText)}>
        {raw
          ? value != null && value !== ""
            ? String(value)
            : "—"
          : typeof value === "number" && value > 0
            ? `$${formatPrice(value)}`
            : "—"}
      </p>
    </div>
  );
}

function ReasonList({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: "long" | "short";
}) {
  return (
    <div>
      <p
        className={cn(
          "mb-1 text-[10px] font-semibold uppercase tracking-wide",
          tone === "long" ? "text-long" : "text-short",
        )}
      >
        {title}
      </p>
      <ul className="space-y-1">
        {items.slice(0, 6).map((it, i) => (
          <li key={i} className="flex gap-1.5 text-xs text-foreground/85">
            <span
              className={cn(
                "mt-1 size-1 shrink-0 rounded-full",
                tone === "long" ? "bg-long" : "bg-short",
              )}
              aria-hidden="true"
            />
            <span className="leading-snug">{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
