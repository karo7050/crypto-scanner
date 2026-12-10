"""
دیتابیس اسکنر کریپتو - SQLite
Crypto Scanner Database Module

ذخیره:
- OHLCV تاریخچه
- سیگنال‌ها و نتایج
- اخبار
- داده مشتقات
- عملکرد استراتژی
"""
import sqlite3
import os
import json
import logging
from datetime import datetime, timedelta
from typing import Dict, List, Optional

logger = logging.getLogger(__name__)

DB_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'crypto_scanner.db')


class Database:
    """دیتابیس SQLite برای اسکنر"""

    def __init__(self, db_path: str = None):
        self.db_path = db_path or DB_PATH
        self._init_db()

    def _init_db(self):
        """ایجاد جداول"""
        conn = sqlite3.connect(self.db_path)
        c = conn.cursor()

        # جدول کوین‌ها
        c.execute('''CREATE TABLE IF NOT EXISTS coins (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            symbol TEXT UNIQUE NOT NULL,
            name TEXT,
            market_cap REAL,
            current_price REAL,
            volume_24h REAL,
            price_change_24h REAL,
            updated_at TEXT
        )''')

        # جدول OHLCV
        c.execute('''CREATE TABLE IF NOT EXISTS ohlcv (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            symbol TEXT NOT NULL,
            timeframe TEXT NOT NULL,
            timestamp INTEGER NOT NULL,
            open REAL, high REAL, low REAL, close REAL, volume REAL,
            UNIQUE(symbol, timeframe, timestamp)
        )''')

        # جدول سیگنال‌ها
        c.execute('''CREATE TABLE IF NOT EXISTS signals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            symbol TEXT NOT NULL,
            direction TEXT NOT NULL,
            entry_price REAL,
            stop_loss REAL,
            target_1 REAL,
            target_2 REAL,
            target_3 REAL,
            risk_reward REAL,
            confidence REAL,
            signal_strength TEXT,
            long_score REAL,
            short_score REAL,
            rsi_1h REAL,
            rsi_4h REAL,
            reasons_pro TEXT,
            reasons_con TEXT,
            brain_reasoning TEXT,
            status TEXT DEFAULT 'ACTIVE',
            result TEXT,
            return_pct REAL,
            created_at TEXT NOT NULL,
            settled_at TEXT,
            UNIQUE(symbol, direction, created_at)
        )''')

        # جدول اخبار
        c.execute('''CREATE TABLE IF NOT EXISTS news (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            title_fa TEXT,
            source TEXT,
            link TEXT,
            direction TEXT,
            impact TEXT,
            sentiment TEXT,
            keywords TEXT,
            published_at TEXT,
            created_at TEXT NOT NULL,
            UNIQUE(title, source)
        )''')

        # جدول داده مشتقات
        c.execute('''CREATE TABLE IF NOT EXISTS derivatives (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            symbol TEXT NOT NULL,
            oi_value REAL,
            oi_change_pct REAL,
            funding_rate REAL,
            predicted_funding REAL,
            long_ratio REAL,
            short_ratio REAL,
            long_liquidations REAL,
            short_liquidations REAL,
            buy_volume REAL,
            sell_volume REAL,
            buy_pct REAL,
            created_at TEXT NOT NULL
        )''')

        # جدول عملکرد استراتژی
        c.execute('''CREATE TABLE IF NOT EXISTS performance (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL,
            total_signals INTEGER,
            winning_signals INTEGER,
            losing_signals INTEGER,
            win_rate REAL,
            avg_win REAL,
            avg_loss REAL,
            profit_factor REAL,
            max_drawdown REAL,
            UNIQUE(date)
        )''')

        # جدول واچ‌لیست
        c.execute('''CREATE TABLE IF NOT EXISTS watchlist (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            symbol TEXT NOT NULL,
            direction TEXT,
            entry_price REAL,
            stop_loss REAL,
            targets TEXT,
            status TEXT DEFAULT 'WATCHING',
            added_at TEXT NOT NULL,
            last_update TEXT,
            UNIQUE(symbol, direction, added_at)
        )''')

        # ایندکس‌ها
        c.execute('CREATE INDEX IF NOT EXISTS idx_ohlcv_symbol ON ohlcv(symbol, timeframe)')
        c.execute('CREATE INDEX IF NOT EXISTS idx_signals_symbol ON signals(symbol, status)')
        c.execute('CREATE INDEX IF NOT EXISTS idx_news_created ON news(created_at)')

        conn.commit()
        conn.close()
        logger.info(f"دیتابیس آماده: {self.db_path}")

    def save_signal(self, symbol: str, direction: str, entry: float, stop: float,
                    targets: List[float], rr: float, confidence: float,
                    strength: str, long_score: float, short_score: float,
                    rsi_1h: float, rsi_4h: float, reasons_pro: List[str],
                    reasons_con: List[str], reasoning: str):
        """ذخیره سیگنال"""
        conn = sqlite3.connect(self.db_path)
        c = conn.cursor()
        now = datetime.utcnow().isoformat()
        try:
            c.execute('''INSERT OR IGNORE INTO signals
                (symbol, direction, entry_price, stop_loss, target_1, target_2, target_3,
                 risk_reward, confidence, signal_strength, long_score, short_score,
                 rsi_1h, rsi_4h, reasons_pro, reasons_con, brain_reasoning, created_at)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)''',
                (symbol, direction, entry, stop,
                 targets[0] if len(targets) > 0 else 0,
                 targets[1] if len(targets) > 1 else 0,
                 targets[2] if len(targets) > 2 else 0,
                 rr, confidence, strength, long_score, short_score,
                 rsi_1h, rsi_4h,
                 json.dumps(reasons_pro, ensure_ascii=False),
                 json.dumps(reasons_con, ensure_ascii=False),
                 reasoning, now))
            conn.commit()
        except Exception as e:
            logger.error(f"خطا در ذخیره سیگنال: {e}")
        finally:
            conn.close()

    def settle_signal(self, signal_id: int, result: str, return_pct: float):
        """تسویه سیگنال (WIN/LOSS)"""
        conn = sqlite3.connect(self.db_path)
        c = conn.cursor()
        now = datetime.utcnow().isoformat()
        c.execute('UPDATE signals SET status=?, result=?, return_pct=?, settled_at=? WHERE id=?',
                  (result, result, return_pct, now, signal_id))
        conn.commit()
        conn.close()

    def get_active_signals(self) -> List[Dict]:
        """دریافت سیگنال‌های فعال"""
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        c = conn.cursor()
        c.execute('SELECT * FROM signals WHERE status="ACTIVE" ORDER BY created_at DESC')
        rows = c.fetchall()
        conn.close()
        return [dict(r) for r in rows]

    def get_recent_signals(self, limit: int = 20) -> List[Dict]:
        """دریافت سیگنال‌های اخیر"""
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        c = conn.cursor()
        c.execute('SELECT * FROM signals ORDER BY created_at DESC LIMIT ?', (limit,))
        rows = c.fetchall()
        conn.close()
        return [dict(r) for r in rows]

    def get_performance_stats(self) -> Dict:
        """آمار عملکرد"""
        conn = sqlite3.connect(self.db_path)
        c = conn.cursor()
        c.execute('SELECT status, COUNT(*) as count, AVG(return_pct) as avg_ret FROM signals WHERE status IN ("WIN","LOSS") GROUP BY status')
        rows = c.fetchall()
        conn.close()

        wins = 0
        losses = 0
        avg_win = 0
        avg_loss = 0
        for row in rows:
            if row[0] == 'WIN':
                wins = row[1]
                avg_win = row[2] or 0
            elif row[0] == 'LOSS':
                losses = row[1]
                avg_loss = abs(row[2] or 0)

        total = wins + losses
        win_rate = (wins / total * 100) if total > 0 else 0
        profit_factor = (wins * avg_win) / (losses * avg_loss) if losses > 0 and avg_loss > 0 else 0

        return {
            'total_signals': total,
            'wins': wins,
            'losses': losses,
            'win_rate': round(win_rate, 1),
            'avg_win': round(avg_win, 2),
            'avg_loss': round(avg_loss, 2),
            'profit_factor': round(profit_factor, 2),
        }

    def save_news(self, title: str, title_fa: str, source: str, link: str,
                  direction: str, impact: str, sentiment: str, keywords: List[str]):
        """ذخیره خبر"""
        conn = sqlite3.connect(self.db_path)
        c = conn.cursor()
        now = datetime.utcnow().isoformat()
        try:
            c.execute('''INSERT OR IGNORE INTO news
                (title, title_fa, source, link, direction, impact, sentiment, keywords, created_at)
                VALUES (?,?,?,?,?,?,?,?,?)''',
                (title, title_fa, source, link, direction, impact, sentiment,
                 json.dumps(keywords, ensure_ascii=False), now))
            conn.commit()
        except Exception as e:
            pass
        finally:
            conn.close()

    def get_recent_news(self, limit: int = 20) -> List[Dict]:
        """دریافت اخبار اخیر"""
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        c = conn.cursor()
        c.execute('SELECT * FROM news ORDER BY created_at DESC LIMIT ?', (limit,))
        rows = c.fetchall()
        conn.close()
        return [dict(r) for r in rows]

    def save_derivatives(self, symbol: str, data: Dict):
        """ذخیره داده مشتقات"""
        conn = sqlite3.connect(self.db_path)
        c = conn.cursor()
        now = datetime.utcnow().isoformat()
        try:
            c.execute('''INSERT INTO derivatives
                (symbol, oi_value, oi_change_pct, funding_rate, predicted_funding,
                 long_ratio, short_ratio, long_liquidations, short_liquidations,
                 buy_volume, sell_volume, buy_pct, created_at)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)''',
                (symbol, data.get('oi_value', 0), data.get('oi_change_pct', 0),
                 data.get('funding_rate', 0), data.get('predicted_funding_rate', 0),
                 data.get('long_ratio', 0), data.get('short_ratio', 0),
                 data.get('long_liquidations_24h', 0), data.get('short_liquidations_24h', 0),
                 data.get('buy_volume', 0), data.get('sell_volume', 0),
                 data.get('buy_pct', 50), now))
            conn.commit()
        except Exception as e:
            pass
        finally:
            conn.close()

    def save_ohlcv(self, symbol: str, timeframe: str, candles: List):
        """ذخیره OHLCV"""
        conn = sqlite3.connect(self.db_path)
        c = conn.cursor()
        for candle in candles:
            try:
                c.execute('''INSERT OR IGNORE INTO ohlcv
                    (symbol, timeframe, timestamp, open, high, low, close, volume)
                    VALUES (?,?,?,?,?,?,?,?)''',
                    (symbol, timeframe, candle[0], candle[1], candle[2],
                     candle[3], candle[4], candle[5]))
            except Exception:
                pass
        conn.commit()
        conn.close()

    def get_all_signals_for_dashboard(self) -> List[Dict]:
        """دریافت همه سیگنال‌ها برای داشبورد"""
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        c = conn.cursor()
        c.execute('''SELECT symbol, direction, entry_price, stop_loss,
                    target_1, target_2, target_3, risk_reward, confidence,
                    signal_strength, rsi_1h, rsi_4h, status, created_at
                    FROM signals ORDER BY created_at DESC LIMIT 50''')
        rows = c.fetchall()
        conn.close()
        return [dict(r) for r in rows]
