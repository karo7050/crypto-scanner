// ====== Formatting helpers ======

/** Format a USD price with appropriate precision based on magnitude. */
export function formatPrice(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  const abs = Math.abs(value);
  if (abs >= 1000) return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (abs >= 1) return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  if (abs >= 0.01) return value.toFixed(4);
  return value.toFixed(6);
}

/** Format a percentage value with a + sign for positives. */
export function formatPercent(value: number | null | undefined, digits = 2): string {
  if (value == null || Number.isNaN(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(digits)}%`;
}

/** Format large USD values in compact form (e.g. $1.2B, $340M). */
export function formatCompactUsd(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(2)}K`;
  return `${sign}$${abs.toFixed(2)}`;
}

/** Format funding rate as a percentage (input is typically a fraction). */
export function formatFunding(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  // Funding rates are usually returned as a decimal fraction (e.g. 0.0001)
  const pct = value * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(4)}%`;
}

/** Format a ratio (e.g. long/short ratio like 1.45). */
export function formatRatio(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return value.toFixed(2);
}

/**
 * Tone for a signed numeric metric.
 * Returns "default" (neutral) when the value is missing so the UI never
 * guesses a bullish/bearish direction from fabricated data.
 */
export function signTone(
  value: number | null | undefined,
): "long" | "short" | "default" {
  if (value == null || Number.isNaN(value)) return "default";
  if (value > 0) return "long";
  if (value < 0) return "short";
  return "default";
}

/** Format a relative time string from an ISO timestamp. */
export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const now = Date.now();
  const diffMs = now - date.getTime();
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day}d ago`;
  return date.toLocaleDateString();
}

/** Format a full date/time. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Normalize a symbol like "BTC/USDT" -> "BTC". */
export function baseSymbol(symbol: string): string {
  if (!symbol) return "";
  return symbol.split("/")[0].toUpperCase();
}

/** Safely parse a JSON-encoded string field that may be a list or string. */
export function parseListField(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean) as string[];
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed.filter(Boolean) as string[];
    } catch {
      // Treat as a single newline/comma delimited string
      return trimmed.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
    }
  }
  return [];
}
