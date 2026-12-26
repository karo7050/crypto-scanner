"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Newspaper, RefreshCw, Search, CircleAlert } from "lucide-react";

import { api, ApiError } from "@/lib/api";
import type { NewsItem } from "@/types";
import { ErrorState, EmptyState } from "@/components/common/states";
import { NewsCard } from "@/components/news/news-card";

type ImpactFilter = "ALL" | "HIGH" | "MEDIUM" | "LOW";
type DirectionFilter = "ALL" | "BULLISH" | "BEARISH" | "NEUTRAL";

export default function NewsPage() {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [impact, setImpact] = useState<ImpactFilter>("ALL");
  const [direction, setDirection] = useState<DirectionFilter>("ALL");
  const reqId = useRef(0);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    try {
      const data = await api.news(50);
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

  // Manual refresh shows the skeleton again (event handler, not an effect).
  const refresh = () => {
    setLoading(true);
    void load();
  };

  useEffect(() => {
    // Defer the initial fetch to a macrotask so the effect body stays
    // setState-free (react-hooks/set-state-in-effect).
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  const filtered = useMemo(() => {
    let list = [...news];
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (n) =>
          n.title?.toLowerCase().includes(q) ||
          (n.title_fa || "").toLowerCase().includes(q) ||
          (n.source || "").toLowerCase().includes(q),
      );
    }
    if (impact !== "ALL") {
      list = list.filter(
        (n) => (n.impact || "LOW").toUpperCase() === impact,
      );
    }
    if (direction !== "ALL") {
      list = list.filter(
        (n) => (n.direction || "NEUTRAL").toUpperCase() === direction,
      );
    }
    return list;
  }, [news, query, impact, direction]);

  const stats = useMemo(() => {
    const high = news.filter((n) => (n.impact || "").toUpperCase() === "HIGH").length;
    const bullish = news.filter((n) => (n.direction || "").toUpperCase() === "BULLISH").length;
    const bearish = news.filter((n) => (n.direction || "").toUpperCase() === "BEARISH").length;
    return { total: news.length, high, bullish, bearish };
  }, [news]);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight sm:text-2xl">
            <Newspaper className="size-5 text-primary" aria-hidden="true" />
            News Feed
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Crypto headlines with impact &amp; direction classification.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
          <RefreshCw
            className={cn("size-3.5", loading && "animate-spin")}
            aria-hidden="true"
          />
          Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatPill label="Total" value={stats.total} tone="default" />
        <StatPill label="High Impact" value={stats.high} tone="short" />
        <StatPill label="Bullish" value={stats.bullish} tone="long" />
        <StatPill label="Bearish" value={stats.bearish} tone="short" />
      </div>

      {/* Filters */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-64">
          <Search
            className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search headlines…"
            className="h-9 pl-8"
            aria-label="Search news"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterGroup
            label="Impact"
            options={["ALL", "HIGH", "MEDIUM", "LOW"] as ImpactFilter[]}
            value={impact}
            onChange={setImpact}
          />
          <FilterGroup
            label="Direction"
            options={["ALL", "BULLISH", "BEARISH", "NEUTRAL"] as DirectionFilter[]}
            value={direction}
            onChange={setDirection}
          />
        </div>
      </div>

      {/* List */}
      <div className="mt-5">
        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-36" />
            ))}
          </div>
        ) : error ? (
          <ErrorState
            message={error}
            onRetry={refresh}
            className="py-8"
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No news matches"
            message="Try a different search or filter."
            className="py-10"
            icon={<CircleAlert className="size-6" />}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item, i) => (
              <NewsCard
                key={`${item.title}-${i}`}
                item={item}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatPill({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "default" | "long" | "short";
}) {
  const toneText =
    tone === "long" ? "text-long" : tone === "short" ? "text-short" : "text-foreground";
  return (
    <div className="rounded-lg border border-border bg-card px-4 py-3">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className={cn("mt-1 font-mono text-lg font-semibold tabular-nums", toneText)}>
        {value}
      </p>
    </div>
  );
}

function FilterGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: T[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}:
      </span>
      <div className="flex items-center gap-1 rounded-md border border-border bg-card p-0.5">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={cn(
              "rounded px-2 py-1 text-xs font-medium uppercase transition-colors",
              value === opt
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}
