"""
تنظیمات مرکزی اسکنر کریپتو
Crypto Scanner Configuration
"""
import os

# ============ تنظیمات کلی ============
MIN_MARKET_CAP_USD = 100_000_000  # حداقل مارکت کپ 100 میلیون دلار
MAX_COINS_TO_SCAN = 80            # حداکثر تعداد کوین‌های اسکن شده (برای جلوگیری از محدودیت API)
TOP_LONG_COUNT = 10               # تعداد پیشنهادهای لانگ
TOP_SHORT_COUNT = 10              # تعداد پیشنهادهای شورت

# ============ تایم فریم‌ها (Top-Down) ============
# ترتیب تحلیل: 1d (24h) → 4h → 1h → 15m (ورود)
TIMEFRAMES = ['1d', '4h', '1h', '15m']

# تعداد کندل‌ها برای هر تایم فریم
CANDLE_LIMITS = {
    '1d': 120,   # ~4 ماه
    '4h': 180,   # ~30 روز
    '1h': 240,   # ~10 روز
    '15m': 200,  # ~50 ساعت
}

# ============ صرافی ============
# توجه: Binance این IP را مسدود کرده، از Bybit استفاده می‌کنیم
EXCHANGE_ID = 'bybit'
EXCHANGE_API_KEY = os.environ.get('BYBIT_API_KEY', '')
EXCHANGE_API_SECRET = os.environ.get('BYBIT_API_SECRET', '')

# ============ CoinGecko ============
COINGECKO_BASE_URL = 'https://api.coingecko.com/api/v3'

# ============ پارامترهای اندیکاتور ============
RSI_PERIOD = 14
RSI_OVERSOLD = 30
RSI_OVERBOUGHT = 70

EMA_FAST = 20
EMA_SLOW = 50
EMA_TREND = 200

MACD_FAST = 12
MACD_SLOW = 26
MACD_SIGNAL = 9

ATR_PERIOD = 14
VOLUME_MA_PERIOD = 20

# ============ پارامترهای امتیازدهی ============
SCORE_WEIGHTS = {
    'trend_alignment': 30,   # هماهنگی روند چند تایم فریم
    'momentum': 20,          # مومنتوم (RSI/MACD)
    'liquidity': 20,         # نقدینگی و جریان پول
    'volume': 15,            # حجم معاملات
    'structure': 15,         # ساختار قیمت (انباشت/شکست)
}

# ============ پارامترهای ورود و استاپ ============
ATR_STOP_MULTIPLIER = 1.5    # ضریب استاپ لاس بر اساس ATR
ATR_TARGET_MULTIPLIER = 3.0  # ضریب هدف سود (Risk/Reward = 1:2)

# ============ مسیر خروجی ============
OUTPUT_DIR = '/home/z/my-project/download/crypto_scanner/output'
OUTPUT_FILE = 'crypto_signals_{timestamp}.xlsx'

# ایجاد پوشه خروجی
os.makedirs(OUTPUT_DIR, exist_ok=True)
