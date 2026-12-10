# راهنمای نصب و راه‌اندازی KARO Crypto Dashboard

این راهنما شما را قدم‌به‌قدم برای دیپلوی داشبورد روی پلتفرم‌های رایگان (Vercel + Supabase + GitHub Actions) همراهی می‌کند.

## معماری نهایی

```
GitHub Actions (هر 4 ساعت)
   ↓ اجرای اسکنر Python
   ↓ ذخیره نتایج در Supabase PostgreSQL
   ↓ ارسال سیگنال‌ها به تلگرام

Vercel (داشبورد Next.js)
   ↓ خواندن داده از Supabase
   ↓ نمایش در مرورگر / Telegram Mini App

Telegram Bot
   ↓ دکمه Dashboard در منو
   ↓ دستورات /signals /scan
```

---

## مرحله 1: ساخت اکانت Supabase (15 دقیقه)

1. به https://supabase.com بروید
2. با GitHub لاگین کنید (رایگان)
3. روی **New Project** کلیک کنید
4. نام پروژه: `karo-crypto`
5. یک رمز دیتابیس قوی انتخاب کنید و آن را ذخیره کنید
6. منطقه (Region): `Southeast Asia (Singapore)` یا `EU Central`
7. روی **Create new project** کلیک کنید
8. حدود 2 دقیقه صبر کنید تا پروژه آماده شود

## مرحله 2: ساخت جداول دیتابیس (5 دقیقه)

1. در داشبورد Supabase، به **SQL Editor** بروید
2. روی **New Query** کلیک کنید
3. محتوای فایل `download/crypto_scanner/supabase_schema.sql` را کپی کنید
4. روی **Run** کلیک کنید
5. باید پیام "Success" ببینید

## مرحله 3: دریافت کلیدهای API (2 دقیقه)

1. در داشبورد Supabase، به **Settings > API** بروید
2. این سه مقدار را کپی کنید:
   - **Project URL** → `SUPABASE_URL`
   - **anon public** → `SUPABASE_ANON_KEY`
   - **service_role secret** → `SUPABASE_SERVICE_KEY` (محرمانه!)

## مرحله 4: افزودن Secretها به GitHub (5 دقیقه)

1. به ریپو GitHub خود بروید: https://github.com/karo7050/crypto-scanner
2. **Settings > Secrets and variables > Actions**
3. روی **New repository secret** کلیک کنید و این‌ها را اضافه کنید:

| نام Secret | مقدار |
|---|---|
| `SUPABASE_URL` | Project URL از مرحله 3 |
| `SUPABASE_SERVICE_KEY` | service_role key |
| `SUPABASE_ANON_KEY` | anon key |
| `TELEGRAM_BOT_TOKEN` | `9173277870:AAF-xSW81V9kQOTxxA1Fx4DYJcb6xsopWvY` |
| `TELEGRAM_CHAT_ID` | `@cryptoplusxx` |
| `COINALYZE_API_KEY` | `5ac34643-1e46-4018-8bee-62ba649f187b` |

## مرحله 5: آپلود کد به GitHub (10 دقیقه)

اگر کد را هنوز آپلود نکرده‌اید:

```bash
cd /home/z/my-project
git init
git remote add origin https://github.com/karo7050/crypto-scanner.git
git add .
git commit -m "KARO Crypto Intelligence Dashboard V2"
git push -u origin main
```

**مهم:** فایل `.env` را به git اضافه نکنید! مطمئن شوید `.gitignore` شامل `.env` است.

## مرحله 6: دیپلوی داشبورد روی Vercel (10 دقیقه)

1. به https://vercel.com بروید
2. با GitHub لاگین کنید
3. روی **Add New > Project** کلیک کنید
4. ریپو `karo7050/crypto-scanner` را انتخاب کنید
5. Framework Preset: **Next.js** (خودکار تشخیص داده می‌شود)
6. در بخش **Environment Variables** این‌ها را اضافه کنید:

| نام | مقدار |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SERVICE_KEY` | service_role key |
| `SUPABASE_ANON_KEY` | anon key |

7. روی **Deploy** کلیک کنید
8. حدود 2 دقیقه صبر کنید
9. URL داشبورد را کپی کنید (مثلاً `https://karo-crypto.vercel.app`)

## مرحله 7: تنظیم Telegram Mini App (3 دقیقه)

حالا که داشبورد روی Vercel live است، آن را به Telegram bot متصل کنید:

```bash
cd /home/z/my-project/download/crypto_scanner
python3 telegram_mini_app.py https://karo-crypto.vercel.app
```

این کار:
- دکمه **📊 Dashboard** را به منوی bot اضافه می‌کند
- توضیحات bot را آپدیت می‌کند
- دستورات `/dashboard`، `/signals`، `/scan` را اضافه می‌کند

## مرحله 8: تست (5 دقیقه)

1. در تلگرام، bot خود را باز کنید (@cryptoplusxx)
2. روی منوی پایین-چپ کلیک کنید → **📊 Dashboard**
3. داشبورد داخل تلگرام باز می‌شود
4. یا به URL مستقیم بروید: `https://karo-crypto.vercel.app`

---

## نکات مهم

### هزینه
- **Vercel**: رایگان (تا 100GB bandwidth ماهانه)
- **Supabase**: رایگان (تا 500MB دیتابیس)
- **GitHub Actions**: رایگان (تا 2000 دقیقه ماهانه)
- **Telegram Bot API**: رایگان
- **کل هزینه ماهانه: 0 دلار**

### محدودیت‌ها
- GitHub Actions اسکنر هر 4 ساعت اجرا می‌شود (نه real-time)
- Vercel serverless functionها محدودیت 60 ثانیه دارند
- Supabase free tier: 500MB دیتابیس، 50,000 ریکورد ماهانه

### عیب‌یابی

#### داشبورد خالی است
- مطمئن شوید Supabase env vars در Vercel تنظیم شده‌اند
- مطمئن شوید `supabase_schema.sql` اجرا شده است
- GitHub Actions را دستی اجرا کنید تا داده اولیه وارد شود

#### قیمت‌ها نمایش داده نمی‌شوند
- Binance API ممکن است در برخی کشورها مسدود باشد
- داشبورد به `/api/v1/market/overview` وابسته است

#### Telegram Mini App کار نمی‌کند
- URL باید HTTPS باشد (Vercel خودش HTTPS می‌دهد)
- مطمئن شوید `telegram_mini_app.py` را با URL درست اجرا کرده‌اید

---

## دستورات مفید

### اجرای دستی اسکنر
```bash
cd /home/z/my-project/download/crypto_scanner
python3 run_scanner.py --headless
```

### تست اتصال Supabase
```bash
cd /home/z/my-project/download/crypto_scanner
python3 supabase_client.py
```

### تست API routes
```bash
curl https://karo-crypto.vercel.app/api/v1/health
curl https://karo-crypto.vercel.app/api/v1/market/overview
curl https://karo-crypto.vercel.app/api/v1/signals?limit=5
```

### آپدیت Telegram Mini App
```bash
python3 telegram_mini_app.py https://karo-crypto.vercel.app
```

---

## پشتیبانی

اگر مشکلی پیش آمد:
1. لاگ‌های Vercel را در **Dashboard > Deployments > Logs** چک کنید
2. لاگ‌های GitHub Actions را در **Actions** tab چک کنید
3. جدول Supabase را در **Table Editor** چک کنید که داده وارد شده باشد
