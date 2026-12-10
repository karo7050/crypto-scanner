"use client";

import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ChevronRight } from "lucide-react";
import type { Signal } from "@/types";
import {
  DirectionBadge,
  ConfidenceBar,
} from "@/components/common/badges";
import { formatPrice, timeAgo, baseSymbol, parseListField } from "@/lib/format";

interface SignalTableProps {
  signals: Signal[];
  emptyMessage?: string;
  /** Show result column (WIN/LOSS) when available. */
  showResult?: boolean;
}

const RESULT_TONE: Record<string, string> = {
  WIN: "bg-long text-long border-long",
  LOSS: "bg-short text-short border-short",
};

export function SignalTable({
  signals,
  emptyMessage = "No signals found.",
  showResult = false,
}: SignalTableProps) {
  const router = useRouter();

  if (signals.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        {emptyMessage}
      </div>
    );
  }

  const go = (symbol: string) => {
    const sym = baseSymbol(symbol);
    router.push(`/coin/${encodeURIComponent(sym)}`);
  };

  return (
    <div className="max-h-[60vh] overflow-y-auto custom-scroll">
      <Table>
        <TableHeader className="sticky top-0 z-10 bg-card">
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-[110px]">Symbol</TableHead>
            <TableHead>Direction</TableHead>
            <TableHead className="text-right">Entry</TableHead>
            <TableHead className="text-right hidden sm:table-cell">Stop</TableHead>
            <TableHead className="text-right hidden md:table-cell">TP1</TableHead>
            <TableHead className="text-right">R/R</TableHead>
            <TableHead className="text-right">Conf.</TableHead>
            <TableHead className="text-right">Age</TableHead>
            {showResult && (
              <TableHead className="text-right hidden sm:table-cell">Result</TableHead>
            )}
            <TableHead className="w-[28px]"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {signals.map((s, i) => {
            const sym = baseSymbol(s.symbol);
            const reasons = parseListField(s.reasons_pro);
            return (
              <TableRow
                key={`${s.symbol}-${s.created_at}-${i}`}
                className="cursor-pointer hover:bg-accent"
                onClick={() => go(s.symbol)}
              >
                <TableCell className="font-medium">
                  <span className="hover:underline">{sym}</span>
                </TableCell>
                <TableCell>
                  <DirectionBadge direction={s.direction} />
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {s.entry_price ? `$${formatPrice(s.entry_price)}` : "—"}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums text-short hidden sm:table-cell">
                  {s.stop_loss ? `$${formatPrice(s.stop_loss)}` : "—"}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums text-long hidden md:table-cell">
                  {s.target_1 ? `$${formatPrice(s.target_1)}` : "—"}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {s.risk_reward != null ? `${s.risk_reward.toFixed(2)}R` : "—"}
                </TableCell>
                <TableCell className="text-right">
                  <ConfidenceBar value={s.confidence} />
                </TableCell>
                <TableCell
                  className="text-right text-xs text-muted-foreground"
                  title={reasons[0] || undefined}
                >
                  {timeAgo(s.created_at)}
                </TableCell>
                {showResult && (
                  <TableCell className="text-right hidden sm:table-cell">
                    {s.result ? (
                      <Badge
                        variant="outline"
                        className={cn(
                          "border-transparent uppercase",
                          RESULT_TONE[s.result] ||
                            "bg-muted text-muted-foreground",
                        )}
                      >
                        {s.result}
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                )}
                <TableCell>
                  <ChevronRight
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
