"use client";

import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Layers, Percent, Users, Flame } from "lucide-react";
import type { DerivativesData } from "@/types";
import {
  formatCompactUsd,
  formatFunding,
  formatRatio,
} from "@/lib/format";

interface DerivativesPanelProps {
  data?: DerivativesData | null;
}

export function DerivativesPanel({ data }: DerivativesPanelProps) {
  const oi = data?.oi ?? 0;
  const oiChange = data?.oi_change ?? 0;
  const funding = data?.funding ?? 0;
  const longRatio = data?.long_ratio ?? 0;
  const shortRatio = data?.short_ratio ?? 0;
  const longLiq = data?.liquidations_long ?? 0;
  const shortLiq = data?.liquidations_short ?? 0;

  const totalRatio = longRatio + shortRatio;
  const longPct = totalRatio > 0 ? (longRatio / totalRatio) * 100 : 50;
  const shortPct = totalRatio > 0 ? (shortRatio / totalRatio) * 100 : 50;

  const totalLiq = longLiq + shortLiq;
  const longLiqPct = totalLiq > 0 ? (longLiq / totalLiq) * 100 : 50;
  const shortLiqPct = totalLiq > 0 ? (shortLiq / totalLiq) * 100 : 50;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Layers className="size-4 text-primary" aria-hidden="true" />
          Derivatives
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Metric
            icon={Layers}
            label="Open Interest"
            value={formatCompactUsd(oi)}
            tone={oiChange >= 0 ? "long" : "short"}
            sub={
              <span
                className={cn(
                  oiChange >= 0 ? "text-long" : "text-short",
                )}
              >
                {oiChange >= 0 ? "+" : ""}
                {oiChange.toFixed(2)}%
              </span>
            }
          />
          <Metric
            icon={Percent}
            label="Funding Rate"
            value={formatFunding(funding)}
            tone={funding >= 0 ? "long" : "short"}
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
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
            <span>{longPct.toFixed(1)}% Long</span>
            <span>{shortPct.toFixed(1)}% Short</span>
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
              {formatCompactUsd(totalLiq)}
            </span>
          </div>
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
