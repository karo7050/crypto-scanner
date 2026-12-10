"use client";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  ExternalLink,
  Flame,
  AlertTriangle,
  Info,
} from "lucide-react";
import type { NewsItem } from "@/types";
import { timeAgo, parseListField } from "@/lib/format";

const IMPACT_META: Record<
  string,
  { tone: string; icon: typeof Flame }
> = {
  HIGH: { tone: "bg-short text-short border-short", icon: Flame },
  MEDIUM: {
    tone: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    icon: AlertTriangle,
  },
  LOW: { tone: "bg-muted text-muted-foreground border-border", icon: Info },
};

const DIRECTION_META: Record<
  string,
  { tone: string; label: string; icon: typeof ArrowUpRight }
> = {
  BULLISH: { tone: "text-long", label: "Bullish", icon: ArrowUpRight },
  BEARISH: { tone: "text-short", label: "Bearish", icon: ArrowDownRight },
  NEUTRAL: { tone: "text-muted-foreground", label: "Neutral", icon: Minus },
};

export function NewsCard({ item }: { item: NewsItem }) {
  const direction = (item.direction || "neutral").toUpperCase();
  const impact = (item.impact || "LOW").toUpperCase();
  const impactMeta = IMPACT_META[impact] || IMPACT_META.LOW;
  const dirMeta =
    DIRECTION_META[direction] || DIRECTION_META.NEUTRAL;
  const ImpactIcon = impactMeta.icon;
  const DirIcon = dirMeta.icon;
  const keywords = parseListField(item.keywords);

  const Wrapper = item.link ? "a" : "div";
  const wrapperProps = item.link
    ? {
        href: item.link,
        target: "_blank" as const,
        rel: "noopener noreferrer" as const,
      }
    : {};

  return (
    <Wrapper
      {...wrapperProps}
      className={cn(
        "group flex flex-col gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:bg-accent/40",
        item.link && "cursor-pointer",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className={cn("border-transparent uppercase", impactMeta.tone)}
          >
            <ImpactIcon className="size-3" aria-hidden="true" />
            {impact}
          </Badge>
          <span
            className={cn(
              "inline-flex items-center gap-1 text-xs font-semibold uppercase",
              dirMeta.tone,
            )}
          >
            <DirIcon className="size-3.5" aria-hidden="true" />
            {dirMeta.label}
          </span>
        </div>
        <span className="text-[11px] text-muted-foreground">
          {timeAgo(item.published_at || item.created_at)}
        </span>
      </div>

      <div className="space-y-1">
        <h3 className="text-sm font-semibold leading-snug text-foreground group-hover:text-primary">
          {item.title}
        </h3>
        {item.title_fa && (
          <p
            className="text-xs leading-snug text-muted-foreground"
            dir="rtl"
            lang="fa"
          >
            {item.title_fa}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        {item.source && (
          <span className="rounded bg-secondary px-1.5 py-0.5 font-medium">
            {item.source}
          </span>
        )}
        {keywords.slice(0, 4).map((k, i) => (
          <span
            key={i}
            className="rounded border border-border px-1.5 py-0.5"
          >
            #{k}
          </span>
        ))}
        {item.link && (
          <span className="ml-auto inline-flex items-center gap-0.5 text-primary opacity-0 transition-opacity group-hover:opacity-100">
            Read
            <ExternalLink className="size-3" aria-hidden="true" />
          </span>
        )}
      </div>
    </Wrapper>
  );
}
