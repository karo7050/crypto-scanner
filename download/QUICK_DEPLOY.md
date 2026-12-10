# KARO Crypto Dashboard - Quick Deploy Guide

## TL;DR - 30 minutes to production

### Step 1: Supabase Setup (10 min)
1. Go to https://supabase.com → Sign up with GitHub
2. Create new project: `karo-crypto`
3. Go to SQL Editor → New Query
4. Paste contents of `download/crypto_scanner/supabase_schema.sql` → Run
5. Go to Settings > API → Copy these 3 values:
   - `SUPABASE_URL` (Project URL)
   - `SUPABASE_ANON_KEY` (anon public)
   - `SUPABASE_SERVICE_KEY` (service_role secret)

### Step 2: GitHub Secrets (5 min)
Go to: https://github.com/karo7050/crypto-scanner/settings/secrets/actions

Add these secrets:
- `SUPABASE_URL` = your Project URL
- `SUPABASE_SERVICE_KEY` = your service_role key
- `SUPABASE_ANON_KEY` = your anon key
- `TELEGRAM_BOT_TOKEN` = `9173277870:AAF-xSW81V9kQOTxxA1Fx4DYJcb6xsopWvY`
- `TELEGRAM_CHAT_ID` = `@cryptoplusxx`
- `COINALYZE_API_KEY` = `5ac34643-1e46-4018-8bee-62ba649f187b`

### Step 3: Push Code to GitHub (5 min)
```bash
cd /home/z/my-project
git status
git add .
git commit -m "feat: KARO Crypto Dashboard V2 with Supabase + Vercel deploy"
git push origin main
```

### Step 4: Deploy to Vercel (5 min)
1. Go to https://vercel.com → Sign up with GitHub
2. Click "Add New Project"
3. Import repo: `karo7050/crypto-scanner`
4. Framework: Next.js (auto-detected)
5. Environment Variables (click "Add" for each):
   - `SUPABASE_URL` = your Project URL
   - `SUPABASE_SERVICE_KEY` = your service_role key
   - `SUPABASE_ANON_KEY` = your anon key
6. Click "Deploy"
7. Wait ~2 min → Copy your URL (e.g., `https://karo-crypto.vercel.app`)

### Step 5: Trigger First Scan (2 min)
1. Go to GitHub → your repo → Actions tab
2. Click "Crypto Scanner - Every 4 Hours"
3. Click "Run workflow" → Run
4. Wait ~5 min for scan to complete
5. Data now in Supabase!

### Step 6: Setup Telegram Mini App (3 min)
```bash
cd /home/z/my-project/download/crypto_scanner
python3 telegram_mini_app.py https://karo-crypto.vercel.app
```

### DONE!
- Dashboard: https://karo-crypto.vercel.app
- In Telegram: open your bot → click menu button → Dashboard opens

---

## Files Created/Modified

| File | Purpose |
|---|---|
| `download/crypto_scanner/supabase_schema.sql` | PostgreSQL schema for Supabase |
| `download/crypto_scanner/supabase_client.py` | Python Supabase client (dual-mode) |
| `download/crypto_scanner/database.py` | Updated to write to Supabase + SQLite |
| `download/crypto_scanner/db_query.py` | Updated to read from Supabase (auto-fallback to SQLite) |
| `download/crypto_scanner/telegram_mini_app.py` | Setup Telegram Web App button |
| `download/crypto_scanner/requirements.txt` | Added supabase + python-dotenv |
| `download/crypto-scanner-workflow-template.yml` | GitHub Actions with Supabase secrets |
| `.env.example` | All environment variables documented |
| `vercel.json` | Vercel deployment config |
| `download/SETUP_FA.md` | Detailed Persian setup guide |
| `download/QUICK_DEPLOY.md` | This file |

## Architecture Summary

```
┌──────────────────────────────────────────────────────────────┐
│                        USER                                   │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐   │
│  │  Browser     │    │  Telegram    │    │  Mobile      │   │
│  │  (web URL)   │    │  (Mini App)  │    │  (PWA)       │   │
│  └──────┬───────┘    └──────┬───────┘    └──────┬───────┘   │
└─────────┼───────────────────┼───────────────────┼───────────┘
          │                   │                   │
          └───────────────────┼───────────────────┘
                              │
                    ┌─────────▼─────────┐
                    │     VERCEL        │
                    │  (Next.js app)    │
                    │  Dashboard + API  │
                    └─────────┬─────────┘
                              │
                    ┌─────────▼─────────┐
                    │    SUPABASE       │
                    │  (PostgreSQL)     │
                    │  - signals        │
                    │  - news           │
                    │  - derivatives    │
                    │  - performance    │
                    └─────────▲─────────┘
                              │
                    ┌─────────┴─────────┐
                    │  GITHUB ACTIONS   │
                    │  (every 4 hours)  │
                    │                   │
                    │  Scanner (Python) │
                    │  ↓                │
                    │  Coinalyze API    │
                    │  Binance API      │
                    │  News RSS         │
                    │  LLM Brain        │
                    └───────────────────┘
                              │
                    ┌─────────▼─────────┐
                    │    TELEGRAM       │
                    │  Bot @cryptoplusxx │
                    │  Channel signals  │
                    └───────────────────┘
```

## Cost: $0/month
- Vercel Free: 100GB bandwidth
- Supabase Free: 500MB database
- GitHub Actions Free: 2000 min/month
- Telegram Bot API: Free
