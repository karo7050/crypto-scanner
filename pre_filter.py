"""
لایه ۱: Pre-Filter عددی و سخت‌گیرانه
Layer 1: Strict Numeric Pre-Filter

فیلترها:
1. حداقل حجم 24h ($5M)
2. عمق Order Book (نقدینگی)
3. جهش حجم غیرعادی (2.5x میانگین)
4. Market Regime (روند BTC + دامیننس)
5. حداقل نوسان معقول

خروجی: فقط ارزهای شایسه → لایه ۲
"""
import sys, os, time, logging
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from typing import Dict, List, Tuple
import config

logger = logging.getLogger(__name__)

# حداقل حجم 24h (دلار)
MIN_VOLUME_24H = 5_000_000  # $5M

# ضریب جهش حجم غیرعادی
VOLUME_ANOMALY_MULTIPLIER = 2.5  # حجم فعلی > 2.5x میانگین (اختیاری - برای boost)

# حداقل نوسان (ATR%)
MIN_VOLATILITY_PCT = 1.0  # حداقل 1% نوسان

# حداکثر نوسان (نوسان شدید = پرریسک)
MAX_VOLATILITY_PCT = 15.0  # نوسان بیش از 15% = پرریسک


class PreFilter:
    """لایه ۱: فیلتر عددی سخت‌گیرانه"""

    @staticmethod
    def filter_coins(coins: List[Dict], fetcher) -> Tuple[List[Dict], Dict]:
        """
        فیلتر کردن کوین‌ها قبل از تحلیل عمیق

        برمی‌گرداند:
        - لیست کوین‌های عبور کرده
        - گزارش فیلتر
        """
        report = {
            'total': len(coins),
            'passed': 0,
            'rejected_low_volume': 0,
            'rejected_low_liquidity': 0,
            'rejected_no_volume_anomaly': 0,
            'rejected_high_volatility': 0,
            'rejected_market_regime': 0,
        }

        # 1. Market Regime: بررسی روند BTC
        btc_regime = PreFilter._check_btc_regime(fetcher)
        logger.info(f"Market Regime: BTC={btc_regime['trend']} | حساسیت لانگ: {btc_regime['long_sensitivity']}")

        passed = []

        for coin in coins:
            base = coin.get('base', '')
            symbol = coin.get('symbol', '')

            # 2. فیلتر حجم 24h
            volume_24h = coin.get('total_volume', 0) or coin.get('quoteVolume', 0)
            if volume_24h < MIN_VOLUME_24H:
                report['rejected_low_volume'] += 1
                continue

            try:
                # 3. دریافت داده سریع برای فیلتر
                df_1h = fetcher.fetch_ohlcv(symbol, '1h', limit=30)
                if df_1h is None or len(df_1h) < 25:
                    continue

                # 4. فیلتر نوسان (ATR%)
                import numpy as np
                highs = df_1h['high'].values[-20:]
                lows = df_1h['low'].values[-20:]
                closes = df_1h['close'].values[-20:]
                atr_pct = np.mean((highs - lows) / closes * 100)

                if atr_pct < MIN_VOLATILITY_PCT:
                    continue  # نوسان خیلی کم - بی‌حرکت

                if atr_pct > MAX_VOLATILITY_PCT:
                    report['rejected_high_volatility'] += 1
                    continue  # نوسان شدید - پرریسک

                # 5. فیلتر جهش حجم غیرعادی
                volumes = df_1h['volume'].values[-20:]
                avg_vol = np.mean(volumes[:-1])  # میانگین بدون کندل اخیر
                last_vol = volumes[-1]
                vol_ratio = last_vol / avg_vol if avg_vol > 0 else 1

                # اگر حجم غیرعادی بالاست = علاقه فعال
                has_volume_anomaly = vol_ratio >= VOLUME_ANOMALY_MULTIPLIER

                # volume anomaly اختیاری است - اگر حجم عادی است ولی بقیه فیلترها OK، قبول کن

                # 6. فیلتر Order Book depth (نقدینگی) - سبک
                # فقط برای کوین‌هایی که عبور کرده‌اند، چک نقدینگی
                ob_liquidity = 500_000  # پیش‌فرض قبول
                try:
                    order_book = fetcher.fetch_order_book(symbol, limit=10)
                    if order_book:
                        bids = order_book.get('bids', [])
                        asks = order_book.get('asks', [])
                        if bids and asks:
                            bid_vol = sum(float(b[1]) for b in bids[:5])
                            ask_vol = sum(float(a[1]) for a in asks[:5])
                            mid_price = (float(bids[0][0]) + float(asks[0][0])) / 2
                            ob_liquidity = (bid_vol + ask_vol) * mid_price
                except Exception:
                    pass  # اگر Order Book در دسترس نبود، قبول کن

                if ob_liquidity < 100_000:  # کاهش به $100K
                    report['rejected_low_liquidity'] += 1
                    continue

                # 7. Market Regime filter
                # فقط در بازار نزولی شدید، ارزهای صعودی بدون حجم را رد کن
                price_change = coin.get('price_change_24h', 0)
                is_bullish_coin = price_change > 0

                if btc_regime['trend'] == 'strong_bearish' and is_bullish_coin and not has_volume_anomaly and vol_ratio < 1.0:
                    # فقط اگر حجم واقعا پایین است رد کن
                    report['rejected_market_regime'] += 1
                    continue

                # عبور از همه فیلترها
                coin['_pre_filter'] = {
                    'volume_24h': volume_24h,
                    'atr_pct': float(atr_pct),
                    'vol_ratio': float(vol_ratio),
                    'has_volume_anomaly': has_volume_anomaly,
                    'ob_liquidity': float(ob_liquidity),
                    'btc_regime': btc_regime['trend'],
                }
                passed.append(coin)

                if has_volume_anomaly:
                    logger.info(f"  ⚡ {base}: حجم غیرعلی ({vol_ratio:.1f}x) | نقدینگی: ${ob_liquidity/1e6:.1f}M")

                time.sleep(0.1)

            except Exception as e:
                logger.debug(f"خطا در pre-filter {symbol}: {e}")
                continue

        report['passed'] = len(passed)
        logger.info(f"Pre-Filter: {report['total']} → {report['passed']} عبور کردند")
        logger.info(f"  رد شده: حجم={report['rejected_low_volume']} | نقدینگی={report['rejected_low_liquidity']} | نوسان={report['rejected_high_volatility']} | رژیم={report['rejected_market_regime']}")

        return passed, report

    @staticmethod
    def _check_btc_regime(fetcher) -> Dict:
        """
        بررسی رژیم بازار با BTC
        - روند BTC
        - دامیننس (در صورت دسترسی)
        - حساسیت لانگ/شورت
        """
        result = {
            'trend': 'neutral',
            'long_sensitivity': 'normal',
            'short_sensitivity': 'normal',
            'btc_change_24h': 0,
            'btc_rsi': 50,
        }

        try:
            # دریافت داده BTC
            df_btc = fetcher.fetch_ohlcv('BTC/USDT', '4h', limit=60)
            if df_btc is None or len(df_btc) < 50:
                return result

            from indicators import Indicators
            df_btc = Indicators.compute_all(df_btc)
            state = Indicators.get_current_state(df_btc)

            btc_price = state['close']
            btc_rsi = state['rsi']
            btc_trend = state.get('trend_dir', 'خنثی')
            btc_adx = state.get('adx', 0)

            # دریافت تغییر 24h
            ticker = fetcher.fetch_ticker('BTC/USDT')
            btc_change = ticker.get('percentage', 0) if ticker else 0

            result['btc_change_24h'] = btc_change
            result['btc_rsi'] = btc_rsi

            # تعیین رژیم
            if btc_trend == 'نزولی' and btc_adx > 25:
                if btc_change < -3:
                    result['trend'] = 'strong_bearish'
                    result['long_sensitivity'] = 'high'  # لانگ سخت‌تر
                    result['short_sensitivity'] = 'low'  # شورت راحت‌تر
                else:
                    result['trend'] = 'bearish'
                    result['long_sensitivity'] = 'medium'
            elif btc_trend == 'صعودی' and btc_adx > 25:
                if btc_change > 3:
                    result['trend'] = 'strong_bullish'
                    result['short_sensitivity'] = 'high'
                    result['long_sensitivity'] = 'low'
                else:
                    result['trend'] = 'bullish'
                    result['short_sensitivity'] = 'medium'
            else:
                result['trend'] = 'neutral'

            # فیلتر RSI برای BTC
            if btc_rsi < 25:
                result['trend'] = 'oversold_bounce'  # احتمال بازگشت
                result['long_sensitivity'] = 'low'
                result['short_sensitivity'] = 'high'  # شورت خطرناک
            elif btc_rsi > 75:
                result['trend'] = 'overbought_dump'  # احتمال ریزش
                result['long_sensitivity'] = 'high'
                result['short_sensitivity'] = 'low'

        except Exception as e:
            logger.warning(f"خطا در BTC regime: {e}")

        return result
