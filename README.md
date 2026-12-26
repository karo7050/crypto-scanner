# MarketPlus — Smart Crypto Market Intelligence

داشبورد هوشمند تحلیل بازار کریپتو + ربات اسکنر خودکار. اسکنر هر ۴ ساعت به‌صورت خودکار بازار را بررسی کرده و ۱۰ پیشنهاد لانگ و ۱۰ پیشنهاد شورت با نقاط ورود، استاپ لاس و اهداف سود به کانال تلگرام ارسال می‌کند؛ نتایج در Supabase ذخیره و روی داشبورد MarketPlus (Cloudflare Workers) نمایش داده می‌شود.

- **داشبورد (Frontend + API):** Next.js 16 روی Cloudflare Workers (OpenNext)
- **اسکنر (Scanner):** Python روی GitHub Actions + تلگرام
- **دیتابیس:** Supabase (Postgres)

## ویژگی‌ها

- **تحلیل چند تایم فریم** (Top-Down): 1d → 4h → 1h → 15m
- **تحلیل نقدینگی**: MFI, OBV, CMF, ADL, تشخیص انباشت/توزیع
- **تحلیل Order Book**: فشار خرید/فروش، دیوارهای نقدینگی
- **تحلیل حجم ورود**: بررسی حجم در 1h و 15m برای تایید نقطه ورود
- **تقویم رویدادهای اقتصادی**: FOMC, CPI, NFP, PPI, GDP + هشدار و راهنمایی
- **محاسبه نقطه ورود و استاپ لاس**: ATR + حمایت/مقاومت + Order Book
- **خروجی PDF و Excel** با دلایل کامل انتخاب
- **ارسال خودکار به تلگرام** با خلاصه، PDF و Excel
- **فیلتر استیبل‌کوین‌ها** (USDT, USDC, USDE و...)
- **حداقل مارکت کپ 100 میلیون دلار**

## زمان‌بندی خودکار با GitHub Actions (هر 4 ساعت)

| زمان تهران | توضیح |
|-----------|-------|
| 04:00 | اسکن صبحگاهی |
| 08:00 | اسکن صبح |
| 12:00 | اسکن ظهر |
| 15:30 | قبل از جلسه فدرال رزرو |
| 20:00 | اسکن عصر |
| 00:00 | اسکن نیمه‌شب |

## راه‌اندازی

### 1. کلون Repository

```bash
git clone https://github.com/YOUR_USERNAME/crypto-scanner.git
cd crypto-scanner
```

### 2. نصب وابستگی‌ها

```bash
pip install -r requirements.txt
```

### 3. تنظیم تلگرام

1. با **@BotFather** یک ربات بسازید و Bot Token دریافت کنید
2. ربات را به کانال خود به‌عنوان Administrator اضافه کنید
3. در GitHub Repository → Settings → Secrets and variables → Actions:
   - `TELEGRAM_BOT_TOKEN` = توکن ربات شما
   - `TELEGRAM_CHAT_ID` = `@your_channel_name` یا chat_id

### 4. فعال‌سازی GitHub Actions

1. به تب **Actions** بروید
2. اگر هشدار بود، **Enable workflows** را بزنید
3. برای تست دستی: **Run Workflow** را بزنید

## اجرای محلی

```bash
# اجرای کامل + ارسال به تلگرام
python3 run_scheduled.py

# فقط اسکن بدون تلگرام
python3 main.py

# تست اتصال تلگرام
python3 test_telegram.py

# اجرای زمان‌بند دائمی (برای سرور)
python3 scheduler_daemon.py
```

## ساختار پروژه

```
crypto_scanner/
├── .github/workflows/
│   └── crypto-scanner.yml      # GitHub Actions (هر 4 ساعت)
├── config.py                   # تنظیمات و منطقه زمانی تهران
├── data_fetcher.py             # دریافت داده (CoinGecko + Bybit)
├── indicators.py               # اندیکاتورهای تکنیکال
├── liquidity.py                # تحلیل نقدینگی و Order Book
├── multi_tf.py                 # تحلیل چند تایم فریم + تحلیل حجم
├── signal_engine.py            # موتور امتیازدهی و سیگنال
├── entry_exit.py               # محاسبه نقطه ورود/استاپ/هدف
├── events_calendar.py          # تقویم رویدادهای اقتصادی
├── report.py                   # تولید گزارش Excel
├── pdf_report.py               # تولید گزارش PDF
├── telegram_sender.py          # ارسال به تلگرام
├── run_scheduled.py            # اجرای کامل + تلگرام
├── scheduler_daemon.py         # زمان‌بند دائمی (سرور)
├── test_telegram.py            # تست اتصال تلگرام
├── requirements.txt            # وابستگی‌ها
└── .gitignore
```

## سیستم امتیازدهی

| فاکتور | وزن | توضیح |
|--------|-----|-------|
| هماهنگی روند چند تایم فریم | 30% | 1d → 4h → 1h → 15m |
| مومنتوم | 20% | RSI, MACD, تقاطع EMA |
| نقدینگی و جریان پول | 20% | CMF, OBV, انباشت/توزیع |
| حجم معاملات | 15% | نسبت به میانگین + تحلیل حجم ورود |
| ساختار + Order Book | 15% | فشار خرید/فروش، دیوارها |

## راهنمای تحلیل حجم

| ایموجی | معنی | توضیح |
|--------|------|-------|
| 🟢 | ورود قوی | حجم تایید می‌کند (Spike/Surge) |
| 🟡 | احتیاط | حجم متوسط |
| 🔴 | هشدار خروج | حجم در حال کاهش |
| ⚪ | خنثی | حجم نرمال |

## هشدار
<!-- redeploy -->

این ابزار صرفاً تحلیلی است و **توصیه سرمایه‌گذاری نیست**. همیشه مدیریت ریسک شخصی اعمال کنید.

## لایسنس

MIT License - استفاده آزاد
