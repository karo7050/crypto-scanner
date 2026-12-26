"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Newspaper, ChevronRight, CircleAlert } from "lucide-react";
import type { NewsItem } from "@/types";
import { api, ApiError } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/common/states";
import { baseSymbol } from "@/lib/format";

function impactTone(impact?: string | null) {
  const v = (impact || "").toUpperCase();
  if (v === "HIGH") return "bg-short text-short border-short";
  if (v === "MEDIUM") return "bg-amber-500/15 text-amber-400 border-amber-500/30";
  return "bg-muted text-muted-foreground border-border";
}

function directionTone(direction?: string | null) {
  const v = (direction || "").toLowerCase();
  if (v === "bullish") return "text-long";
  if (v === "bearish") return "text-short";
  return "text-muted-foreground";
}

function NewsTickerItem({ item }: { item: NewsItem }) {
  const direction = item.direction || "neutral";
  return (
    <span className="inline-flex items-center gap-2 px-6 text-sm">
      <span
        className={cn(
          "inline-flex items-center rounded border px-1.5 py-0 text-[9px] font-semibold uppercase",
          impactTone(item.impact),
        )}
      >
        {item.impact || "LOW"}
      </span>
      <span
        className={cn("font-semibold uppercase", directionTone(direction))}
      >
        {direction}
      </span>
      <span className="text-foreground/90">{item.title}</span>
      {item.source && (
        <span className="text-muted-foreground">— {item.source}</span>
      )}
    </span>
  );
}

export function NewsTicker() {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    try {
      const data = await api.news(30);
      if (id !== reqId.current) return;
      setNews(data.news);
      setError(null);
    } catch (err) {
      if (id !== reqId.current) return;
      setError(err instanceof ApiError ? err.message : "Failed to load news");
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Defer the initial fetch to a macrotask so the effect body stays
    // setState-free (react-hooks/set-state-in-effect).
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 overflow-hidden rounded-lg border border-border bg-card px-4 py-3">
        <Newspaper className="size-4 shrink-0 text-muted-foreground" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-border bg-card p-3">
        <ErrorState
          title="News feed unavailable"
          message={error}
          onRetry={load}
          className="border-transparent bg-transparent py-2"
        />
      </div>
    );
  }

  if (!news.length) {
    return (
      <div className="flex items-center gap-2 overflow-hidden rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
        <CircleAlert className="size-4 shrink-0" />
        <span>No recent news items</span>
      </div>
    );
  }

  // Duplicate items to allow seamless infinite scroll.
  const items = [...news, ...news];

  return (
    <div className="relative flex items-stretch overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex shrink-0 items-center gap-2 border-r border-border bg-secondary px-4 py-3 text-sm font-semibold">
        <Newspaper className="size-4 text-primary" aria-hidden="true" />
        <span className="hidden sm:inline">News</span>
      </div>
      <div className="relative flex-1 overflow-hidden">
        <div className="flex h-full w-max items-center whitespace-nowrap animate-ticker py-3">
          {items.map((item, idx) => (
            <Link
              key={`${item.title}-${idx}`}
              href={item.link || "/news"}
              target={item.link ? "_blank" : undefined}
              rel={item.link ? "noopener noreferrer" : undefined}
              className="inline-flex items-center hover:bg-accent/40"
              title={item.title}
            >
              <NewsTickerItem item={item} />
            </Link>
          ))}
        </div>
        {/* gradient fades */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-card to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-card to-transparent" />
      </div>
      <Link
        href="/news"
        className="flex shrink-0 items-center gap-1 border-l border-border px-3 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        All
        <ChevronRight className="size-3" aria-hidden="true" />
      </Link>
    </div>
  );
}

// Silence unused import in some builds.
void baseSymbol;
