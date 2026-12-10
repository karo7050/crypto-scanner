#!/usr/bin/env python3
"""
DB query helper for the Next.js dashboard.
Called by src/lib/scanner-data.ts via child_process.

Usage:
  python3 db_query.py <command> [args as JSON]

Commands:
  health
  signals <limit>
  active_signals
  signal_by_symbol <symbol>
  news <limit>
  performance
  market_overview
  coins
  coin_analysis <symbol>

Outputs JSON to stdout.
"""
import json
import os
import sqlite3
import sys
import urllib.request
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent.parent / "crypto_scanner.db"


def get_db():
    if not DB_PATH.exists():
        # Fallback: try project root download folder
        alt = Path(__file__).resolve().parent.parent.parent / "download" / "crypto_scanner.db"
        if alt.exists():
            return sqlite3.connect(str(alt))
        raise FileNotFoundError(f"Database not found: {DB_PATH}")
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    return conn


def parse_reasons(v):
    if not v:
        return None
    try:
        parsed = json.loads(v)
        if isinstance(parsed, list):
            return parsed
        if isinstance(parsed, str):
            return [parsed]
    except Exception:
        pass
    # split on newlines or |
    return [s.strip() for s in v.replace("|", "\n").splitlines() if s.strip()]


def map_signal(row):
    d = dict(row)
    d["reasons_pro"] = parse_reasons(d.get("reasons_pro"))
    d["reasons_con"] = parse_reasons(d.get("reasons_con"))
    return d


def cmd_health(_):
    return {"status": "ok", "version": "2.0.0", "time": iso_now()}


def cmd_signals(args):
    limit = int(args[0]) if args else 20
    conn = get_db()
    try:
        rows = conn.execute(
            "SELECT * FROM signals ORDER BY created_at DESC LIMIT ?", (limit,)
        ).fetchall()
        return [map_signal(r) for r in rows]
    finally:
        conn.close()


def cmd_active_signals(_):
    conn = get_db()
    try:
        rows = conn.execute(
            "SELECT * FROM signals WHERE status = 'ACTIVE' ORDER BY created_at DESC"
        ).fetchall()
        return [map_signal(r) for r in rows]
    finally:
        conn.close()


def cmd_signal_by_symbol(args):
    symbol = args[0].upper() if args else ""
    conn = get_db()
    try:
        row = conn.execute(
            "SELECT * FROM signals WHERE symbol = ? ORDER BY created_at DESC LIMIT 1",
            (symbol,),
        ).fetchone()
        return map_signal(row) if row else None
    finally:
        conn.close()


def cmd_news(args):
    limit = int(args[0]) if args else 20
    conn = get_db()
    try:
        rows = conn.execute(
            "SELECT * FROM news ORDER BY created_at DESC LIMIT ?", (limit,)
        ).fetchall()
        out = []
        for r in rows:
            d = dict(r)
            kw = d.get("keywords")
            if kw:
                try:
                    parsed = json.loads(kw)
                    d["keywords"] = parsed if isinstance(parsed, list) else [str(parsed)]
                except Exception:
                    d["keywords"] = [s.strip() for s in str(kw).split(",") if s.strip()]
            out.append(d)
        return out
    finally:
        conn.close()


def cmd_performance(_):
    conn = get_db()
    try:
        stats = conn.execute(
            """SELECT
                 COUNT(*) AS total_signals,
                 SUM(CASE WHEN result='WIN' THEN 1 ELSE 0 END) AS winning_signals,
                 SUM(CASE WHEN result='LOSS' THEN 1 ELSE 0 END) AS losing_signals,
                 AVG(CASE WHEN result='WIN' THEN return_pct END) AS avg_win,
                 AVG(CASE WHEN result='LOSS' THEN return_pct END) AS avg_loss
               FROM signals WHERE result IS NOT NULL"""
        ).fetchone()
        total = stats["total_signals"] or 0
        wins = stats["winning_signals"] or 0
        losses = stats["losing_signals"] or 0
        settled = wins + losses
        win_rate = wins / settled if settled > 0 else 0
        avg_win = stats["avg_win"] or 0
        avg_loss_abs = abs(stats["avg_loss"] or 0)
        profit_factor = (
            (avg_win * wins) / (avg_loss_abs * losses)
            if avg_loss_abs > 0 and losses > 0
            else (999 if wins > 0 else 0)
        )
        return {
            "total_signals": total,
            "wins": wins,
            "losses": losses,
            "win_rate": win_rate,
            "avg_win": avg_win,
            "avg_loss": -avg_loss_abs,
            "profit_factor": profit_factor,
            "max_drawdown": 0,
        }
    finally:
        conn.close()


def fetch_binance_ticker(symbol: str):
    """Fetch 24h ticker from Binance public API (no key required)."""
    try:
        url = f"https://api.binance.com/api/v3/ticker/24hr?symbol={symbol}"
        req = urllib.request.Request(url, headers={"User-Agent": "KARO-Dashboard/2.0"})
        with urllib.request.urlopen(req, timeout=5) as resp:
            data = json.loads(resp.read().decode())
        return {
            "lastPrice": data.get("lastPrice", "0"),
            "priceChangePercent": data.get("priceChangePercent", "0"),
            "quoteVolume": data.get("quoteVolume", "0"),
        }
    except Exception as e:
        return None


def cmd_market_overview(_):
    btc = fetch_binance_ticker("BTCUSDT")
    eth = fetch_binance_ticker("ETHUSDT")

    btc_funding = 0.0001
    btc_oi = 18_000_000_000
    long_ratio = 0.5
    short_ratio = 0.5
    try:
        conn = get_db()
        try:
            row = conn.execute(
                "SELECT * FROM derivatives WHERE symbol LIKE 'BTC%' ORDER BY created_at DESC LIMIT 1"
            ).fetchone()
            if row:
                d = dict(row)
                if d.get("funding_rate") is not None:
                    btc_funding = d["funding_rate"]
                if d.get("oi_value") is not None:
                    btc_oi = d["oi_value"]
                if d.get("long_ratio") is not None:
                    long_ratio = d["long_ratio"]
                if d.get("short_ratio") is not None:
                    short_ratio = d["short_ratio"]
        finally:
            conn.close()
    except Exception:
        pass

    return {
        "btc_price": float(btc["lastPrice"]) if btc else 0,
        "btc_change_24h": float(btc["priceChangePercent"]) if btc else 0,
        "eth_price": float(eth["lastPrice"]) if eth else 0,
        "eth_change_24h": float(eth["priceChangePercent"]) if eth else 0,
        "btc_funding": btc_funding,
        "btc_oi": btc_oi,
        "btc_ls_ratio": {"long": long_ratio, "short": short_ratio},
        "timestamp": iso_now(),
    }


def cmd_coins(_):
    conn = get_db()
    try:
        rows = conn.execute(
            """SELECT s.* FROM signals s
               INNER JOIN (
                 SELECT symbol, MAX(created_at) AS max_created
                 FROM signals GROUP BY symbol
               ) m ON s.symbol = m.symbol AND s.created_at = m.max_created
               ORDER BY s.created_at DESC"""
        ).fetchall()
        coins = [map_signal(r) for r in rows]
    finally:
        conn.close()

    # Enrich top 30 with live prices (sequential to avoid rate limits)
    import time
    for c in coins[:30]:
        sym = c["symbol"].replace("/", "").upper()
        t = fetch_binance_ticker(sym)
        if t:
            c["price"] = float(t["lastPrice"])
            c["change_24h"] = float(t["priceChangePercent"])
            c["volume_24h"] = float(t["quoteVolume"])
    return {"coins": coins, "count": len(coins)}


def cmd_coin_analysis(args):
    raw = args[0].upper() if args else "BTC"
    # Normalise: accept both "BTC" and "BTC/USDT" -> "BTC/USDT"
    if "/" not in raw:
        symbol = raw + "/USDT"
    else:
        symbol = raw
    base = symbol.split("/")[0]
    binance_symbol = symbol.replace("/", "").upper()
    t = fetch_binance_ticker(binance_symbol)
    price = float(t["lastPrice"]) if t else 0

    conn = get_db()
    row = None
    deriv = None
    try:
        # Try exact match first, then LIKE match on the base symbol
        row = conn.execute(
            "SELECT * FROM signals WHERE symbol = ? ORDER BY created_at DESC LIMIT 1",
            (symbol,),
        ).fetchone()
        if not row:
            row = conn.execute(
                "SELECT * FROM signals WHERE symbol LIKE ? ORDER BY created_at DESC LIMIT 1",
                (f"{base}/%",),
            ).fetchone()
        deriv = conn.execute(
            "SELECT * FROM derivatives WHERE symbol LIKE ? ORDER BY created_at DESC LIMIT 1",
            (f"{base}%",),
        ).fetchone()
    finally:
        conn.close()

    rsi1 = (dict(row).get("rsi_1h") if row else None) or 50
    rsi4 = (dict(row).get("rsi_4h") if row else None) or 50
    direction = (dict(row).get("direction") if row else "NEUTRAL") or "NEUTRAL"
    confidence = (dict(row).get("confidence") if row else None) or 0.5

    def trend(rsi):
        return "BULLISH" if rsi > 55 else "BEARISH" if rsi < 45 else "NEUTRAL"

    d = dict(deriv) if deriv else {}
    return {
        "symbol": symbol,
        "base": base,
        "price": price,
        "rsi_1h": rsi1,
        "rsi_4h": rsi4,
        "adx": 25,
        "atr": price * 0.02,
        "trend_1h": trend(rsi1),
        "trend_4h": trend(rsi4),
        "smc": {
            "direction": direction.upper(),
            "score": round(confidence * 100),
            "structure": (
                "Bullish BOS"
                if direction.upper() == "LONG"
                else "Bearish BOS"
                if direction.upper() == "SHORT"
                else "Range"
            ),
        },
        "derivatives": {
            "oi": d.get("oi_value") or 0,
            "oi_change": d.get("oi_change_pct") or 0,
            "funding": d.get("funding_rate") or 0,
            "long_ratio": d.get("long_ratio") or 0.5,
            "short_ratio": d.get("short_ratio") or 0.5,
            "liquidations_long": d.get("long_liquidations") or 0,
            "liquidations_short": d.get("short_liquidations") or 0,
        },
        "timestamp": iso_now(),
    }


def iso_now():
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).isoformat()


COMMANDS = {
    "health": cmd_health,
    "signals": cmd_signals,
    "active_signals": cmd_active_signals,
    "signal_by_symbol": cmd_signal_by_symbol,
    "news": cmd_news,
    "performance": cmd_performance,
    "market_overview": cmd_market_overview,
    "coins": cmd_coins,
    "coin_analysis": cmd_coin_analysis,
}


def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "missing command"}))
        sys.exit(1)
    cmd = sys.argv[1]
    args = sys.argv[2:]
    fn = COMMANDS.get(cmd)
    if not fn:
        print(json.dumps({"error": f"unknown command: {cmd}"}))
        sys.exit(1)
    try:
        result = fn(args)
        print(json.dumps(result, default=str))
    except Exception as e:
        print(json.dumps({"error": str(e)}))
        sys.exit(1)


if __name__ == "__main__":
    main()
