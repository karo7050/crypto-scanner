"use client";

import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Layers, Percent, Users, Flame, CircleAlert } from "lucide-react";
import type { DerivativesData } from "@/types";
import {
  formatCompactUsd,
  formatFunding,
  formatRatio,
  signTone,
} from "@/lib/format";

interface DerivativesPanelProps {
  data?: DerivativesData | null;
}

export function DerivativesPanel({ data }: DerivativesPanelProps) {
  // Keep nulls as null — never substitute zeros for missing market data.
  const oi = data?.oi ?? null;
  const oiChange = data?.oi_change ?? null;
  const funding = data?.funding ?? null;
  const longRatio = data?.long_ratio ?? null;
  const shortRatio = data?.short_ratio ?? null;
  const longLiq = data?.liquidations_long ?? null;
  const shortLiq = data?.liquidations_short ?? null;

  const allUnavailable = [
    oi,
    oiChange,
    funding,
    longRatio,
    shortRatio,
    longLiq,
    shortLiq,
  ].every((v) => v == null);

  const longPct =
    longRatio != null && shortRatio != null && longRatio + shortRatio > 0
      ? (longRatio / (longRatio + shortRatio)) * 100
      : null;
  const shortPct = longPct != null ? 100 - longPct : null;

  const totalLiq =
    longLiq != null && shortLiq != null ? longLiq + shortLiq : null;
  const longLiqPct =
    longLiq != null && shortLiq != null && longLiq + shortLiq > 0
      ? (longLiq / (longLiq + shortLiq)) * 100
      : null;
  const shortLiqPct = longLiqPct != null ? 100 - longLiqPct : null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Layers className="size-4 text-primary" aria-hidden="true" />
          Derivatives
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {allUnavailable && (
          <div className="flex items-center gap-2 rounded-md border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />
            Derivatives data is unavailable for this coin right now.
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Metric
            icon={Layers}
            label="Open Interest"
            value={formatCompactUsd(oi)}
            tone={signTone(oiChange)}
            sub={
              oiChange != null ? (
                <span
                  className={cn(
                    oiChange >= 0 ? "text-long" : "text-short",
                  )}
                >
                  {oiChange >= 0 ? "+" : ""}
                  {oiChange.toFixed(2)}%
                </span>
              ) : (
                <span className="text-muted-foreground">Change —</span>
              )
            }
          />
          <Metric
            icon={Percent}
            label="Funding Rate"
            value={formatFunding(funding)}
            tone={signTone(funding)}
            sub={<span className="text-muted-foreground">8h interval</span>}
          />
        </div>

        {/* Long / Short ratio bar */}
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1 text-muted-foreground">
              <Users className="size-3" aria-hidden="true" />
              Long / Short Ratio
            </span>
            <span className="font-mono tabular-nums">
              <span className="text-long">{formatRatio(longRatio)}</span>
              <span className="text-muted-foreground"> / </span>
              <span className="text-short">{formatRatio(shortRatio)}</span>
            </span>
          </div>
          {longPct != null && shortPct != null ? (
            <div className="flex h-2 w-full overflow-hidden rounded-full">
              <div
                className="bg-long transition-all"
                style={{ width: `${longPct}%` }}
                aria-label={`Long ${longPct.toFixed(1)}%`}
              />
              <div
                className="bg-short transition-all"
                style={{ width: `${shortPct}%` }}
                aria-label={`Short ${shortPct.toFixed(1)}%`}
              />
            </div>
          ) : (
            <div
              className="h-2 w-full rounded-full bg-muted"
              aria-label="Long/Short ratio unavailable"
            />
          )}
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
            <span>{longPct != null ? `${longPct.toFixed(1)}% Long` : "—"}</span>
            <span>{shortPct != null ? `${shortPct.toFixed(1)}% Short` : "—"}</span>
          </div>
        </div>

        {/* Liquidations */}
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1 text-muted-foreground">
              <Flame className="size-3" aria-hidden="true" />
              24h Liquidations
            </span>
            <span className="font-mono tabular-nums text-foreground">
              {totalLiq != null ? formatCompactUsd(totalLiq) : "—"}
            </span>
          </div>
          {longLiqPct != null && shortLiqPct != null ? (
            <div className="flex h-2 w-full overflow-hidden rounded-full">
              <div
                className="bg-short transition-all"
                style={{ width: `${longLiqPct}%` }}
                aria-label={`Long liquidations ${longLiqPct.toFixed(1)}%`}
                title={`Longs liquidated: ${formatCompactUsd(longLiq)}`}
              />
              <div
                className="bg-long transition-all"
                style={{ width: `${shortLiqPct}%` }}
                aria-label={`Short liquidations ${shortLiqPct.toFixed(1)}%`}
                title={`Shorts liquidated: ${formatCompactUsd(shortLiq)}`}
              />
            </div>
          ) : (
            <div
              className="h-2 w-full rounded-full bg-muted"
              aria-label="Liquidation data unavailable"
            />
          )}
          <div className="mt-1 flex justify-between text-[10px]">
            <span className="text-short" title="Long positions liquidated">
              Long {formatCompactUsd(longLiq)}
            </span>
            <span className="text-long" title="Short positions liquidated">
              Short {formatCompactUsd(shortLiq)}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  sub,
  tone = "default",
}: {
  icon: typeof Layers;
  label: string;
  value: string;
  sub?: React.ReactNode;
  tone?: "default" | "long" | "short";
}) {
  const toneText =
    tone === "long" ? "text-long" : tone === "short" ? "text-short" : "text-foreground";
  return (
    <div className="rounded-md border border-border bg-secondary/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        <Icon className={cn("size-3.5", toneText)} aria-hidden="true" />
      </div>
      <p className={cn("mt-1 font-mono text-base font-semibold tabular-nums", toneText)}>
        {value}
      </p>
      {sub && <div className="mt-0.5 text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}
