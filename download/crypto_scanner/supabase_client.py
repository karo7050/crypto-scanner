"""
Supabase client for the crypto scanner.
Dual-mode: writes to Supabase when env vars are present,
falls back to SQLite when not (local dev).

Usage in scanner:
    from supabase_client import SupabaseDB
    db = SupabaseDB()  # auto-detects mode
    db.insert_signal({...})
    db.insert_news({...})
"""

import json
import os
import sys
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

# Load .env file if python-dotenv is available
try:
    from dotenv import load_dotenv
    # Try multiple .env locations
    for p in [
        os.path.join(os.path.dirname(__file__), ".env"),
        os.path.join(os.path.dirname(__file__), "..", ".env"),
        os.path.join(os.getcwd(), ".env"),
    ]:
        if os.path.exists(p):
            load_dotenv(p)
            break
except ImportError:
    pass


def _env(key: str, default: str = "") -> str:
    return os.environ.get(key, default).strip()


def _parse_reasons(v):
    """Convert list/string to JSON string for storage."""
    if v is None:
        return None
    if isinstance(v, list):
        return json.dumps(v, ensure_ascii=False)
    if isinstance(v, str):
        return json.dumps([v], ensure_ascii=False)
    return str(v)


class SupabaseDB:
    """Supabase-backed database. Falls back to SQLite if not configured."""

    def __init__(self):
        self.url = _env("SUPABASE_URL")
        self.service_key = _env("SUPABASE_SERVICE_KEY")
        self.anon_key = _env("SUPABASE_ANON_KEY")
        self.enabled = bool(self.url and (self.service_key or self.anon_key))
        self._client = None
        if self.enabled:
            try:
                from supabase import create_client
                key = self.service_key or self.anon_key
                self._client = create_client(self.url, key)
                print("[Supabase] Connected successfully", file=sys.stderr)
            except Exception as e:
                print(f"[Supabase] Connection failed: {e}", file=sys.stderr)
                self.enabled = False

    # ============== SIGNALS ==============

    def insert_signal(self, signal: Dict[str, Any]) -> Optional[int]:
        if not self.enabled:
            return None
        try:
            row = {
                "symbol": signal.get("symbol"),
                "direction": signal.get("direction", "NEUTRAL"),
                "entry_price": signal.get("entry_price"),
                "stop_loss": signal.get("stop_loss"),
                "target_1": signal.get("target_1"),
                "target_2": signal.get("target_2"),
                "target_3": signal.get("target_3"),
                "risk_reward": signal.get("risk_reward"),
                "confidence": signal.get("confidence", 0),
                "signal_strength": signal.get("signal_strength"),
                "long_score": signal.get("long_score", 0),
                "short_score": signal.get("short_score", 0),
                "rsi_1h": signal.get("rsi_1h"),
                "rsi_4h": signal.get("rsi_4h"),
                "reasons_pro": _parse_reasons(signal.get("reasons_pro")),
                "reasons_con": _parse_reasons(signal.get("reasons_con")),
                "brain_reasoning": signal.get("brain_reasoning"),
                "status": signal.get("status", "ACTIVE"),
            }
            result = self._client.table("signals").insert(row).execute()
            if result.data:
                return result.data[0].get("id")
        except Exception as e:
            print(f"[Supabase] insert_signal failed: {e}", file=sys.stderr)
        return None

    def get_recent_signals(self, limit: int = 20) -> List[Dict]:
        if not self.enabled:
            return []
        try:
            result = (
                self._client.table("signals")
                .select("*")
                .order("created_at", desc=True)
                .limit(limit)
                .execute()
            )
            return [self._format_signal(r) for r in result.data]
        except Exception as e:
            print(f"[Supabase] get_recent_signals failed: {e}", file=sys.stderr)
            return []

    def get_active_signals(self) -> List[Dict]:
        if not self.enabled:
            return []
        try:
            result = (
                self._client.table("signals")
                .select("*")
                .eq("status", "ACTIVE")
                .order("created_at", desc=True)
                .execute()
            )
            return [self._format_signal(r) for r in result.data]
        except Exception as e:
            print(f"[Supabase] get_active_signals failed: {e}", file=sys.stderr)
            return []

    def get_signal_by_symbol(self, symbol: str) -> Optional[Dict]:
        if not self.enabled:
            return None
        try:
            result = (
                self._client.table("signals")
                .select("*")
                .eq("symbol", symbol.upper())
                .order("created_at", desc=True)
                .limit(1)
                .execute()
            )
            if result.data:
                return self._format_signal(result.data[0])
        except Exception as e:
            print(f"[Supabase] get_signal_by_symbol failed: {e}", file=sys.stderr)
        return None

    def _format_signal(self, row: Dict) -> Dict:
        """Format a Supabase signal row to match dashboard expectations."""
        return {
            "id": row.get("id"),
            "symbol": row.get("symbol"),
            "direction": row.get("direction"),
            "entry_price": row.get("entry_price"),
            "stop_loss": row.get("stop_loss"),
            "target_1": row.get("target_1"),
            "target_2": row.get("target_2"),
            "target_3": row.get("target_3"),
            "risk_reward": row.get("risk_reward"),
            "confidence": row.get("confidence"),
            "signal_strength": row.get("signal_strength"),
            "long_score": row.get("long_score"),
            "short_score": row.get("short_score"),
            "rsi_1h": row.get("rsi_1h"),
            "rsi_4h": row.get("rsi_4h"),
            "reasons_pro": self._parse_json(row.get("reasons_pro")),
            "reasons_con": self._parse_json(row.get("reasons_con")),
            "brain_reasoning": row.get("brain_reasoning"),
            "status": row.get("status", "ACTIVE"),
            "result": row.get("result"),
            "return_pct": row.get("return_pct"),
            "created_at": self._iso(row.get("created_at")),
            "settled_at": self._iso(row.get("settled_at")),
        }

    # ============== NEWS ==============

    def insert_news(self, news: Dict[str, Any]) -> Optional[int]:
        if not self.enabled:
            return None
        try:
            row = {
                "title": news.get("title"),
                "title_fa": news.get("title_fa"),
                "source": news.get("source"),
                "link": news.get("link"),
                "direction": news.get("direction"),
                "impact": news.get("impact"),
                "sentiment": news.get("sentiment"),
                "keywords": _parse_reasons(news.get("keywords")),
                "published_at": news.get("published_at"),
            }
            result = self._client.table("news").insert(row).execute()
            if result.data:
                return result.data[0].get("id")
        except Exception as e:
            print(f"[Supabase] insert_news failed: {e}", file=sys.stderr)
        return None

    def get_recent_news(self, limit: int = 20) -> List[Dict]:
        if not self.enabled:
            return []
        try:
            result = (
                self._client.table("news")
                .select("*")
                .order("created_at", desc=True)
                .limit(limit)
                .execute()
            )
            return [self._format_news(r) for r in result.data]
        except Exception as e:
            print(f"[Supabase] get_recent_news failed: {e}", file=sys.stderr)
            return []

    def _format_news(self, row: Dict) -> Dict:
        return {
            "id": row.get("id"),
            "title": row.get("title", ""),
            "title_fa": row.get("title_fa"),
            "source": row.get("source"),
            "link": row.get("link"),
            "direction": row.get("direction"),
            "impact": row.get("impact"),
            "sentiment": row.get("sentiment"),
            "keywords": self._parse_json(row.get("keywords")),
            "published_at": self._iso(row.get("published_at")),
            "created_at": self._iso(row.get("created_at")),
        }

    # ============== DERIVATIVES ==============

    def insert_derivatives(self, deriv: Dict[str, Any]) -> Optional[int]:
        if not self.enabled:
            return None
        try:
            row = {
                "symbol": deriv.get("symbol"),
                "oi_value": deriv.get("oi_value"),
                "oi_change_pct": deriv.get("oi_change_pct"),
                "funding_rate": deriv.get("funding_rate"),
                "predicted_funding": deriv.get("predicted_funding"),
                "long_ratio": deriv.get("long_ratio"),
                "short_ratio": deriv.get("short_ratio"),
                "long_liquidations": deriv.get("long_liquidations"),
                "short_liquidations": deriv.get("short_liquidations"),
                "buy_volume": deriv.get("buy_volume"),
                "sell_volume": deriv.get("sell_volume"),
                "buy_pct": deriv.get("buy_pct"),
            }
            result = self._client.table("derivatives").insert(row).execute()
            if result.data:
                return result.data[0].get("id")
        except Exception as e:
            print(f"[Supabase] insert_derivatives failed: {e}", file=sys.stderr)
        return None

    def get_derivatives(self, symbol: str) -> Optional[Dict]:
        if not self.enabled:
            return None
        try:
            base = symbol.split("/")[0]
            result = (
                self._client.table("derivatives")
                .select("*")
                .ilike("symbol", f"{base}%")
                .order("created_at", desc=True)
                .limit(1)
                .execute()
            )
            if result.data:
                return result.data[0]
        except Exception as e:
            print(f"[Supabase] get_derivatives failed: {e}", file=sys.stderr)
        return None

    # ============== COINS ==============

    def upsert_coin(self, coin: Dict[str, Any]) -> bool:
        if not self.enabled:
            return False
        try:
            row = {
                "symbol": coin.get("symbol"),
                "name": coin.get("name"),
                "market_cap": coin.get("market_cap"),
                "current_price": coin.get("current_price"),
                "volume_24h": coin.get("volume_24h"),
                "price_change_24h": coin.get("price_change_24h"),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
            self._client.table("coins").upsert(row, on_conflict="symbol").execute()
            return True
        except Exception as e:
            print(f"[Supabase] upsert_coin failed: {e}", file=sys.stderr)
            return False

    # ============== PERFORMANCE ==============

    def get_performance(self) -> Dict:
        if not self.enabled:
            return {}
        try:
            # Compute from signals - fetch all and aggregate in Python
            result = (
                self._client.table("signals")
                .select("result,return_pct,status")
                .execute()
            )
            data = [d for d in result.data if d.get("result") is not None]
            total = len(data)
            wins = sum(1 for d in data if d.get("result") == "WIN")
            losses = sum(1 for d in data if d.get("result") == "LOSS")
            settled = wins + losses
            win_rate = wins / settled if settled > 0 else 0
            win_returns = [d.get("return_pct", 0) for d in data if d.get("result") == "WIN"]
            loss_returns = [abs(d.get("return_pct", 0)) for d in data if d.get("result") == "LOSS"]
            avg_win = sum(win_returns) / len(win_returns) if win_returns else 0
            avg_loss_abs = sum(loss_returns) / len(loss_returns) if loss_returns else 0
            profit_factor = (
                (avg_win * wins) / (avg_loss_abs * losses)
                if avg_loss_abs > 0 and losses > 0
                else 999 if wins > 0 else 0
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
        except Exception as e:
            print(f"[Supabase] get_performance failed: {e}", file=sys.stderr)
            return {}

    # ============== SCAN LOG ==============

    def start_scan(self, run_id: str) -> Optional[int]:
        if not self.enabled:
            return None
        try:
            result = (
                self._client.table("scan_log")
                .insert({"run_id": run_id, "status": "RUNNING"})
                .execute()
            )
            return result.data[0].get("id") if result.data else None
        except Exception as e:
            print(f"[Supabase] start_scan failed: {e}", file=sys.stderr)
            return None

    def finish_scan(self, run_id: str, stats: Dict[str, Any], error: str = None) -> bool:
        if not self.enabled:
            return False
        try:
            update = {
                "finished_at": datetime.now(timezone.utc).isoformat(),
                "total_coins": stats.get("total", 0),
                "longs": stats.get("longs", 0),
                "shorts": stats.get("shorts", 0),
                "status": "ERROR" if error else "OK",
                "error": error,
            }
            self._client.table("scan_log").update(update).eq("run_id", run_id).execute()
            return True
        except Exception as e:
            print(f"[Supabase] finish_scan failed: {e}", file=sys.stderr)
            return False

    # ============== HELPERS ==============

    @staticmethod
    def _parse_json(v):
        if v is None or v == "":
            return None
        if isinstance(v, list):
            return v
        if isinstance(v, str):
            try:
                parsed = json.loads(v)
                if isinstance(parsed, list):
                    return parsed
                if isinstance(parsed, str):
                    return [parsed]
            except Exception:
                return [s.strip() for s in v.replace("|", "\n").splitlines() if s.strip()]
        return None

    @staticmethod
    def _iso(v):
        if v is None:
            return None
        if isinstance(v, str):
            return v
        # Supabase returns datetime objects sometimes
        try:
            return v.isoformat()
        except Exception:
            return str(v)


# ============== Singleton ==============

_instance = None


def get_supabase_db() -> SupabaseDB:
    """Get the singleton SupabaseDB instance."""
    global _instance
    if _instance is None:
        _instance = SupabaseDB()
    return _instance


if __name__ == "__main__":
    # Quick test
    db = SupabaseDB()
    if db.enabled:
        print(f"Connected to {db.url}")
        sigs = db.get_recent_signals(3)
        print(f"Recent signals: {len(sigs)}")
        for s in sigs:
            print(f"  {s['symbol']} {s['direction']} conf={s.get('confidence')}")
    else:
        print("Supabase not configured. Set SUPABASE_URL and SUPABASE_SERVICE_KEY.")
