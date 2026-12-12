"""
FastAPI Backend - Crypto Intelligence Dashboard API
REST API + WebSocket برای داشبورد

Endpoints:
- GET /api/v1/market/overview
- GET /api/v1/market/coins
- GET /api/v1/coins/{symbol}/analysis
- GET /api/v1/signals
- GET /api/v1/news
- GET /api/v1/performance
- GET /api/v1/watchlists
- WS /ws/market
"""
import sys, os, json, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi import FastAPI, WebSocket, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Dict, List, Optional
import config
from database import Database
from data_fetcher import DataFetcher
from scanner import UnifiedScanner
from coinalyze_data import CoinalyzeData

app = FastAPI(title="KARO Crypto Intelligence API", version="2.0")

# CORS برای اتصال Next.js
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

db = Database()

# ============ Market Overview ============
@app.get("/api/v1/market/overview")
async def market_overview():
    """خلاصه بازار"""
    try:
        fetcher = DataFetcher()
        btc_ticker = fetcher.fetch_ticker('BTC/USDT')
        eth_ticker = fetcher.fetch_ticker('ETH/USDT')

        # Coinalyze BTC
        btc_ca = CoinalyzeData.get_current_data('BTC')

        return {
            "btc_price": btc_ticker.get('last', 0) if btc_ticker else 0,
            "btc_change_24h": btc_ticker.get('percentage', 0) if btc_ticker else 0,
            "eth_price": eth_ticker.get('last', 0) if eth_ticker else 0,
            "eth_change_24h": eth_ticker.get('percentage', 0) if eth_ticker else 0,
            "btc_funding": btc_ca.get('funding_rate', 0) if btc_ca.get('available') else 0,
            "btc_oi": btc_ca.get('oi_value', 0) if btc_ca.get('available') else 0,
            "btc_ls_ratio": {
                "long": btc_ca.get('long_ratio', 0) if btc_ca.get('available') else 0,
                "short": btc_ca.get('short_ratio', 0) if btc_ca.get('available') else 0,
            },
            "timestamp": config.tehran_now_str(),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============ Coin Scanner ============
@app.get("/api/v1/market/coins")
async def get_coins():
    """لیست کوین‌های اسکن شده"""
    signals = db.get_all_signals_for_dashboard()
    return {"coins": signals, "count": len(signals)}

# ============ Coin Detail ============
@app.get("/api/v1/coins/{symbol}/analysis")
async def coin_analysis(symbol: str):
    """تحلیل تکمیلی یک ارز"""
    try:
        fetcher = DataFetcher()
        symbol = symbol.upper() + '/USDT' if '/' not in symbol else symbol.upper()

        # دریافت داده
        tf_data = fetcher.fetch_all_timeframes(symbol)
        if len(tf_data) < 3:
            raise HTTPException(status_code=404, detail="داده کافی نیست")

        from multi_tf import MultiTimeframeAnalyzer
        from indicators import Indicators
        from smc_analyzer import SMCAnalyzer
        from coinalyze_data import CoinalyzeData

        analysis = MultiTimeframeAnalyzer.analyze_all(tf_data)
        smc = SMCAnalyzer.analyze_multi_tf(tf_data)

        base = symbol.replace('/USDT', '')
        ca = CoinalyzeData.get_current_data(base)

        state_1h = analysis.get('1h', {}).get('state', {})
        state_4h = analysis.get('4h', {}).get('state', {})

        return {
            "symbol": symbol,
            "price": state_1h.get('close', 0),
            "rsi_1h": state_1h.get('rsi', 0),
            "rsi_4h": state_4h.get('rsi', 0),
            "adx": state_1h.get('adx', 0),
            "atr": state_1h.get('atr', 0),
            "trend_1h": state_1h.get('trend_dir', ''),
            "trend_4h": state_4h.get('trend_dir', ''),
            "smc": {
                "direction": smc.get('combined_direction', ''),
                "score": smc.get('combined_score', 0),
            },
            "derivatives": {
                "oi": ca.get('oi_value', 0) if ca.get('available') else 0,
                "oi_change": ca.get('oi_change_pct', 0) if ca.get('available') else 0,
                "funding": ca.get('funding_rate', 0) if ca.get('available') else 0,
                "long_ratio": ca.get('long_ratio', 0) if ca.get('available') else 0,
                "short_ratio": ca.get('short_ratio', 0) if ca.get('available') else 0,
                "liquidations_long": ca.get('long_liquidations_24h', 0) if ca.get('available') else 0,
                "liquidations_short": ca.get('short_liquidations_24h', 0) if ca.get('available') else 0,
            },
            "timestamp": config.tehran_now_str(),
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============ Signals ============
@app.get("/api/v1/signals")
async def get_signals(limit: int = 20):
    """سیگنال‌های اخیر"""
    signals = db.get_recent_signals(limit)
    return {"signals": signals, "count": len(signals)}

# ============ Active Signals ============
@app.get("/api/v1/signals/active")
async def get_active_signals():
    """سیگنال‌های فعال"""
    signals = db.get_active_signals()
    return {"signals": signals, "count": len(signals)}

# ============ News ============
@app.get("/api/v1/news")
async def get_news(limit: int = 20):
    """اخبار اخیر"""
    news = db.get_recent_news(limit)
    return {"news": news, "count": len(news)}

# ============ Performance ============
@app.get("/api/v1/performance")
async def get_performance():
    """آمار عملکرد"""
    stats = db.get_performance_stats()
    return stats

# ============ Scan Trigger ============
@app.post("/api/v1/scan/run")
async def trigger_scan():
    """اجرای اسکن دستی"""
    try:
        fetcher = DataFetcher()
        scanner = UnifiedScanner(fetcher)
        coins = fetcher.fetch_top_market_cap_coins()
        decisions = scanner.scan_market(coins)

        # ذخیره در دیتابیس
        from core.data_models import Decision
        for d in decisions:
            if d.decision in [Decision.LONG, Decision.SHORT]:
                db.save_signal(
                    symbol=d.symbol,
                    direction=d.decision.value,
                    entry=d.entry_price,
                    stop=d.stop_loss,
                    targets=[d.target_1, d.target_2, d.target_3],
                    rr=d.risk_reward,
                    confidence=d.confidence,
                    strength=d.signal_strength,
                    long_score=d.data.get('long_score', 0) if hasattr(d, 'data') else 0,
                    short_score=d.data.get('short_score', 0) if hasattr(d, 'data') else 0,
                    rsi_1h=d.data.get('rsi_1h', 0) if hasattr(d, 'data') else 0,
                    rsi_4h=d.data.get('rsi_4h', 0) if hasattr(d, 'data') else 0,
                    reasons_pro=d.reasons_pro,
                    reasons_con=d.reasons_con,
                    reasoning=d.brain_reasoning,
                )

        return {
            "status": "success",
            "total": len(decisions),
            "longs": sum(1 for d in decisions if d.decision == Decision.LONG),
            "shorts": sum(1 for d in decisions if d.decision == Decision.SHORT),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============ WebSocket ============
@app.websocket("/ws/market")
async def websocket_market(websocket: WebSocket):
    """WebSocket برای قیمت زنده"""
    await websocket.accept()
    try:
        fetcher = DataFetcher()
        while True:
            # ارسال قیمت BTC و ETH هر ۵ ثانیه
            btc = fetcher.fetch_ticker('BTC/USDT')
            eth = fetcher.fetch_ticker('ETH/USDT')
            await websocket.send_json({
                "btc": btc.get('last', 0) if btc else 0,
                "eth": eth.get('last', 0) if eth else 0,
                "timestamp": config.tehran_now_str(),
            })
            await asyncio.sleep(5)
    except Exception:
        pass

# ============ Health Check ============
@app.get("/api/v1/health")
async def health():
    return {"status": "ok", "version": "2.0", "time": config.tehran_now_str()}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
