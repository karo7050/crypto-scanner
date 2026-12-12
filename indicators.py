"""
اندیکاتورهای تکنیکال با pandas-ta-classic
Technical Indicators Module - pandas-ta-classic

استراتژی سفارشی: RSI + MACD + ATR + ADX + MFI + BB + EMA + OBV + CMF
محاسبه ATR-based Entry/SL/TP
"""
import pandas as pd
import numpy as np
import pandas_ta_classic as ta
import logging
from typing import Dict, Tuple

logger = logging.getLogger(__name__)

# استراتژی سفارشی اسکنر
ScannerStrategy = ta.Strategy(
    name="TelegramScanner_v1",
    description="استراتژی اصلی اسکنر (RSI + MACD + ATR + ADX + MFI + BB + EMA + OBV + CMF)",
    ta=[
        {"kind": "ema", "length": 21},
        {"kind": "ema", "length": 50},
        {"kind": "ema", "length": 200},
        {"kind": "adx", "length": 14},
        {"kind": "rsi", "length": 14},
        {"kind": "macd", "fast": 12, "slow": 26, "signal": 9},
        {"kind": "mfi", "length": 14},
        {"kind": "atr", "length": 14},
        {"kind": "bbands", "length": 20, "std": 2},
        {"kind": "obv"},
        {"kind": "cmf", "length": 20},
        {"kind": "stoch", "length": 14, "smooth_k": 3, "smooth_d": 3},
    ]
)


class Indicators:
    """محاسبه همه اندیکاتورها با pandas-ta-classic"""

    @staticmethod
    def compute_all(df: pd.DataFrame) -> pd.DataFrame:
        """اجرای استراتژی کامل روی دیتافریم"""
        if df is None or len(df) < 50:
            return df

        df = df.copy()
        # اطمینان از lowercase columns
        df.columns = [c.lower() for c in df.columns]

        try:
            df.ta.strategy(ScannerStrategy)
        except Exception as e:
            logger.debug(f"خطا در strategy: {e}")
            df = Indicators._manual_compute(df)

        # اضافه کردن alias های قدیمی برای سازگاری با multi_tf.py و liquidity.py
        df = Indicators._add_aliases(df)

        return df

    @staticmethod
    def _add_aliases(df: pd.DataFrame) -> pd.DataFrame:
        """افزودن ستون‌های قدیمی برای سازگاری"""
        alias_map = {
            'RSI_14': 'rsi',
            'ATRr_14': 'atr',
            'ADX_14': 'adx',
            'MFI_14': 'mfi',
            'EMA_21': 'ema_fast',
            'EMA_50': 'ema_slow',
            'EMA_200': 'ema_trend',
            'MACD_12_26_9': 'macd',
            'MACDs_12_26_9': 'macd_signal',
            'MACDh_12_26_9': 'macd_diff',
            'BBU_20_2.0': 'bb_upper',
            'BBL_20_2.0': 'bb_lower',
            'BBM_20_2.0': 'bb_middle',
            'STOCHk_14_3_3': 'stoch_k',
            'STOCHd_14_3_3': 'stoch_d',
            'OBV': 'obv',
            'CMF_20': 'cmf',
        }
        for new_name, old_name in alias_map.items():
            if new_name in df.columns and old_name not in df.columns:
                df[old_name] = df[new_name]

        # volume_ma و volume_ratio (دستی)
        if 'volume' in df.columns:
            df['volume_ma'] = df['volume'].rolling(window=20).mean()
            df['volume_ratio'] = df['volume'] / df['volume_ma']
            df['volume_ratio'] = df['volume_ratio'].fillna(1.0)

        # bb_width
        if 'bb_upper' in df.columns and 'bb_middle' in df.columns:
            df['bb_width'] = (df['bb_upper'] - df['bb_lower']) / df['bb_middle']

        # trend flags
        if 'ema_fast' in df.columns and 'ema_slow' in df.columns:
            df['trend_bullish'] = (df['ema_fast'] > df['ema_slow'])
            df['trend_bearish'] = (df['ema_fast'] < df['ema_slow'])

        # momentum flags
        if 'rsi' in df.columns and 'macd_diff' in df.columns:
            df['momentum_bearish'] = (df['rsi'] > 25) & (df['rsi'] < 50) & (df['macd_diff'] < 0)
            df['momentum_bullish'] = (df['rsi'] > 50) & (df['rsi'] < 75) & (df['macd_diff'] > 0)
            df['oversold'] = df['rsi'] < 25
            df['overbought'] = df['rsi'] > 75
            df['trend_bullish'] = df['trend_bullish'] | df['momentum_bullish']
            df['trend_bearish'] = df['trend_bearish'] | df['momentum_bearish']
            df.loc[df['oversold'], 'trend_bearish'] = False
            df.loc[df['overbought'], 'trend_bullish'] = False

        return df

    @staticmethod
    def _manual_compute(df: pd.DataFrame) -> pd.DataFrame:
        """محاسبه دستی در صورت خطای strategy"""
        try:
            df['EMA_21'] = ta.ema(df['close'], length=21)
            df['EMA_50'] = ta.ema(df['close'], length=50)
            df['RSI_14'] = ta.rsi(df['close'], length=14)
            df['ATRr_14'] = ta.atr(df['high'], df['low'], df['close'], length=14)
            df['MACD_12_26_9'] = ta.macd(df['close'], fast=12, slow=26, signal=9)['MACD_12_26_9']
            df['ADX_14'] = ta.adx(df['high'], df['low'], df['close'], length=14)['ADX_14']
            df['MFI_14'] = ta.mfi(df['high'], df['low'], df['close'], df['volume'], length=14)
            df = pd.concat([df, ta.bbands(df['close'], length=20, std=2)], axis=1)
        except Exception as e:
            logger.error(f"خطا در manual compute: {e}")
        return df

    @staticmethod
    def get_current_state(df: pd.DataFrame) -> Dict:
        """استخراج وضعیت فعلی از آخرین کندل"""
        if df is None or len(df) < 50:
            return {}

        last = df.iloc[-1]
        prev = df.iloc[-2] if len(df) > 1 else last

        def safe_get(key, default=0):
            val = last.get(key, default)
            return float(val) if not pd.isna(val) else default

        close = safe_get('close', 0)
        rsi = safe_get('RSI_14', 50)
        atr = safe_get('ATRr_14', close * 0.02)
        adx = safe_get('ADX_14', 0)
        mfi = safe_get('MFI_14', 50)
        ema21 = safe_get('EMA_21', close)
        ema50 = safe_get('EMA_50', close)
        ema200 = safe_get('EMA_200', close) if 'EMA_200' in df.columns else ema50
        macd = safe_get('MACD_12_26_9', 0)
        macd_signal = safe_get('MACDs_12_26_9', 0) if 'MACDs_12_26_9' in df.columns else 0
        macd_diff = safe_get('MACDh_12_26_9', 0) if 'MACDh_12_26_9' in df.columns else 0

        # BB
        bb_upper = safe_get('BBU_20_2.0', close * 1.02)
        bb_lower = safe_get('BBL_20_2.0', close * 0.98)
        bb_middle = safe_get('BBM_20_2.0', close)

        # Stoch
        stoch_k = safe_get('STOCHk_14_3_3', 50)
        stoch_d = safe_get('STOCHd_14_3_3', 50)

        # OBV
        obv = safe_get('OBV', 0)

        # Volume
        vol_ma = df['volume'].rolling(20).mean().iloc[-1] if len(df) >= 20 else df['volume'].mean()
        vol_ratio = float(df['volume'].iloc[-1] / vol_ma) if vol_ma > 0 else 1.0

        # روند
        trend_bullish = (ema21 > ema50) and (close > ema50)
        trend_bearish = (ema21 < ema50) and (close < ema50)

        # مومنتوم هوشمند RSI
        # RSI < 25 = اشباع فروش = احتمال بازگشت (نه نزولی!)
        # RSI > 75 = اشباع خرید = احتمال ریزش (نه صعودی!)
        momentum_bearish = (ema21 < ema50) and (rsi > 25) and (rsi < 50) and (macd_diff < 0)
        momentum_bullish = (ema21 > ema50) and (rsi > 50) and (rsi < 75) and (macd_diff > 0)

        oversold = rsi < 25
        overbought = rsi > 75

        trend_bullish = trend_bullish or momentum_bullish
        trend_bearish = trend_bearish or momentum_bearish

        # اگر اشباع فروش است، روند نزولی را خنثی کن
        if oversold:
            trend_bearish = False
        if overbought:
            trend_bullish = False

        # جهت روند
        if trend_bullish:
            trend_dir = 'صعودی'
        elif trend_bearish:
            trend_dir = 'نزولی'
        else:
            trend_dir = 'خنثی'

        # قدرت روند
        if adx > 25:
            trend_strength = 'قوی'
        elif adx > 20:
            trend_strength = 'متوسط'
        else:
            trend_strength = 'ضعیف'

        # تقاطع‌ها
        prev_macd_diff = float(prev.get('MACDh_12_26_9', 0)) if not pd.isna(prev.get('MACDh_12_26_9', 0)) else 0
        macd_cross_up = (prev_macd_diff < 0) and (macd_diff > 0)
        macd_cross_down = (prev_macd_diff > 0) and (macd_diff < 0)

        prev_ema21 = float(prev.get('EMA_21', 0)) if not pd.isna(prev.get('EMA_21', 0)) else ema21
        prev_ema50 = float(prev.get('EMA_50', 0)) if not pd.isna(prev.get('EMA_50', 0)) else ema50
        ema_cross_up = (prev_ema21 <= prev_ema50) and (ema21 > ema50)
        ema_cross_down = (prev_ema21 >= prev_ema50) and (ema21 < ema50)

        return {
            'close': close,
            'rsi': rsi,
            'atr': atr,
            'adx': adx,
            'mfi': mfi,
            'ema_fast': ema21,
            'ema_slow': ema50,
            'ema_trend': ema200,
            'macd': macd,
            'macd_signal': macd_signal,
            'macd_diff': macd_diff,
            'bb_upper': bb_upper,
            'bb_lower': bb_lower,
            'bb_middle': bb_middle,
            'stoch_k': stoch_k,
            'stoch_d': stoch_d,
            'obv': obv,
            'volume_ratio': vol_ratio,
            'trend_bullish': trend_bullish,
            'trend_bearish': trend_bearish,
            'oversold': oversold,
            'overbought': overbought,
            'trend_dir': trend_dir,
            'trend_strength': trend_strength,
            'macd_cross_up': macd_cross_up,
            'macd_cross_down': macd_cross_down,
            'ema_cross_up': ema_cross_up,
            'ema_cross_down': ema_cross_down,
        }

    @staticmethod
    def find_support_resistance(df: pd.DataFrame, lookback: int = 50) -> Dict:
        """یافتن سطوح حمایت و مقاومت"""
        if df is None or len(df) < lookback:
            return {}

        recent = df.tail(lookback)
        highs = recent['high'].values
        lows = recent['low'].values
        current = recent['close'].iloc[-1]

        window = 3
        resistance_levels = []
        support_levels = []

        for i in range(window, len(highs) - window):
            if highs[i] == max(highs[i - window:i + window + 1]):
                resistance_levels.append(highs[i])
            if lows[i] == min(lows[i - window:i + window + 1]):
                support_levels.append(lows[i])

        nearest_resistance = min([r for r in resistance_levels if r > current], default=current * 1.05)
        nearest_support = max([s for s in support_levels if s < current], default=current * 0.95)

        return {
            'nearest_support': float(nearest_support),
            'nearest_resistance': float(nearest_resistance),
            'all_supports': support_levels[-5:],
            'all_resistances': resistance_levels[-5:],
        }

    @staticmethod
    def calculate_atr_levels(df: pd.DataFrame, direction: str = 'LONG',
                             atr_multiplier: float = 1.5, risk_reward: float = 3.0) -> Dict:
        """
        محاسبه Entry/SL/TP بر اساس ATR (پیشنهاد کاربر)

        direction: 'LONG' یا 'SHORT'
        atr_multiplier: ضریب استاپ (1.5 = 1.5x ATR)
        risk_reward: ضریب هدف نهایی (3.0 = RR 1:3)
        """
        if df is None or len(df) < 20:
            return {}

        df = Indicators.compute_all(df)
        last = df.iloc[-1]
        close = float(last['close'])
        atr = float(last.get('ATRr_14', close * 0.02))

        if pd.isna(atr) or atr <= 0:
            atr = close * 0.02  # fallback

        if direction == 'LONG':
            entry = close
            stop_loss = entry - (atr * atr_multiplier)
            risk = entry - stop_loss
            tp1 = entry + (risk * 1.0)
            tp2 = entry + (risk * 2.0)
            tp3 = entry + (risk * risk_reward)
        else:  # SHORT
            entry = close
            stop_loss = entry + (atr * atr_multiplier)
            risk = stop_loss - entry
            tp1 = entry - (risk * 1.0)
            tp2 = entry - (risk * 2.0)
            tp3 = entry - (risk * risk_reward)

        # محاسبه RR واقعی
        actual_rr = risk_reward if risk > 0 else 0

        # درصد ریسک
        risk_pct = abs(entry - stop_loss) / entry * 100 if entry > 0 else 0

        # اندازه پوزیشن (1% ریسک)
        position_size_pct = 1.0 / risk_pct if risk_pct > 0 else 0

        return {
            'entry': round(entry, 8),
            'stop_loss': round(stop_loss, 8),
            'tp1': round(tp1, 8),
            'tp2': round(tp2, 8),
            'tp3': round(tp3, 8),
            'atr': round(atr, 8),
            'risk': round(risk, 8),
            'risk_pct': round(risk_pct, 2),
            'risk_reward': round(actual_rr, 1),
            'position_size_pct': round(position_size_pct, 1),
            'rsi': round(float(last.get('RSI_14', 50)), 1),
            'adx': round(float(last.get('ADX_14', 0)), 1),
            'mfi': round(float(last.get('MFI_14', 50)), 1),
        }
