-- ============================================================
-- KARO Crypto Intelligence Dashboard - Supabase Schema
-- ============================================================
-- Run this in Supabase SQL Editor (Dashboard > SQL > New Query)
-- After running, you'll get a fully functional PostgreSQL database
-- for the crypto scanner + dashboard.
-- ============================================================

-- Enable UUID extension (Supabase has this by default)
create extension if not exists "uuid-ossp";

-- ============================================================
-- 1. COINS - Market data for tracked coins
-- ============================================================
create table if not exists coins (
  id bigserial primary key,
  symbol text not null unique,
  name text,
  market_cap double precision,
  current_price double precision,
  volume_24h double precision,
  price_change_24h double precision,
  updated_at timestamptz default now()
);

create index if not exists idx_coins_symbol on coins(symbol);
create index if not exists idx_coins_updated on coins(updated_at desc);

-- ============================================================
-- 2. OHLCV - Candlestick data
-- ============================================================
create table if not exists ohlcv (
  id bigserial primary key,
  symbol text not null,
  timeframe text not null,
  timestamp bigint not null,
  open double precision,
  high double precision,
  low double precision,
  close double precision,
  volume double precision,
  unique(symbol, timeframe, timestamp)
);

create index if not exists idx_ohlcv_symbol_tf on ohlcv(symbol, timeframe, timestamp desc);

-- ============================================================
-- 3. SIGNALS - Trading signals from scanner
-- ============================================================
create table if not exists signals (
  id bigserial primary key,
  symbol text not null,
  direction text not null check (direction in ('LONG','SHORT','NEUTRAL')),
  entry_price double precision,
  stop_loss double precision,
  target_1 double precision,
  target_2 double precision,
  target_3 double precision,
  risk_reward double precision,
  confidence double precision default 0,
  signal_strength text,
  long_score double precision default 0,
  short_score double precision default 0,
  rsi_1h double precision,
  rsi_4h double precision,
  reasons_pro text,
  reasons_con text,
  brain_reasoning text,
  status text default 'ACTIVE',
  result text,
  return_pct double precision,
  created_at timestamptz default now(),
  settled_at timestamptz
);

create index if not exists idx_signals_symbol on signals(symbol);
create index if not exists idx_signals_created on signals(created_at desc);
create index if not exists idx_signals_status on signals(status);
create index if not exists idx_signals_direction on signals(direction);

-- ============================================================
-- 4. NEWS - Crypto news with Persian translation
-- ============================================================
create table if not exists news (
  id bigserial primary key,
  title text not null,
  title_fa text,
  source text,
  link text,
  direction text,
  impact text,
  sentiment text,
  keywords text,
  published_at timestamptz,
  created_at timestamptz default now()
);

create index if not exists idx_news_created on news(created_at desc);
create index if not exists idx_news_direction on news(direction);
create index if not exists idx_news_impact on news(impact);

-- ============================================================
-- 5. DERIVATIVES - Open interest, funding, liquidations
-- ============================================================
create table if not exists derivatives (
  id bigserial primary key,
  symbol text not null,
  oi_value double precision,
  oi_change_pct double precision,
  funding_rate double precision,
  predicted_funding double precision,
  long_ratio double precision,
  short_ratio double precision,
  long_liquidations double precision,
  short_liquidations double precision,
  buy_volume double precision,
  sell_volume double precision,
  buy_pct double precision,
  created_at timestamptz default now()
);

create index if not exists idx_deriv_symbol on derivatives(symbol);
create index if not exists idx_deriv_created on derivatives(created_at desc);

-- ============================================================
-- 6. PERFORMANCE - Daily stats snapshot
-- ============================================================
create table if not exists performance (
  id bigserial primary key,
  date text not null unique,
  total_signals integer default 0,
  winning_signals integer default 0,
  losing_signals integer default 0,
  win_rate double precision default 0,
  avg_win double precision default 0,
  avg_loss double precision default 0,
  profit_factor double precision default 0,
  max_drawdown double precision default 0
);

-- ============================================================
-- 7. WATCHLIST - Tracked coins with status
-- ============================================================
create table if not exists watchlist (
  id bigserial primary key,
  symbol text not null unique,
  direction text,
  entry_price double precision,
  stop_loss double precision,
  targets text,
  status text default 'WATCHING',
  added_at timestamptz default now(),
  last_update timestamptz default now()
);

create index if not exists idx_watchlist_status on watchlist(status);

-- ============================================================
-- 8. SCAN_LOG - Track scan executions
-- ============================================================
create table if not exists scan_log (
  id bigserial primary key,
  run_id text not null,
  started_at timestamptz default now(),
  finished_at timestamptz,
  total_coins integer default 0,
  longs integer default 0,
  shorts integer default 0,
  status text default 'RUNNING',
  error text
);

create index if not exists idx_scanlog_started on scan_log(started_at desc);

-- ============================================================
-- ROW LEVEL SECURITY (RLS) Policies
-- ============================================================
-- The dashboard uses the service_role key (bypasses RLS) for all
-- operations from server-side API routes. The anon key is only
-- used for read-only public access if you want to expose data.
-- ============================================================

alter table coins enable row level security;
alter table ohlcv enable row level security;
alter table signals enable row level security;
alter table news enable row level security;
alter table derivatives enable row level security;
alter table performance enable row level security;
alter table watchlist enable row level security;
alter table scan_log enable row level security;

-- Public read access (anyone can view dashboard data)
create policy "Public read coins" on coins for select using (true);
create policy "Public read ohlcv" on ohlcv for select using (true);
create policy "Public read signals" on signals for select using (true);
create policy "Public read news" on news for select using (true);
create policy "Public read derivatives" on derivatives for select using (true);
create policy "Public read performance" on performance for select using (true);
create policy "Public read watchlist" on watchlist for select using (true);
create policy "Public read scan_log" on scan_log for select using (true);

-- ============================================================
-- TABLE PRIVILEGES (GRANT) - REQUIRED!
-- RLS policies are NOT enough: Postgres-level GRANTs must also
-- exist, otherwise the REST API returns 42501 "permission denied
-- for table". The scanner inserts with service_role; the dashboard
-- reads with service_role and anon reads publicly.
-- ============================================================

-- Full access for service_role (scanner + dashboard server)
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Public read for anon/authenticated
grant select on all tables in schema public to anon, authenticated;

-- Apply automatically to tables created in the future
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant select on tables to anon, authenticated;

-- ============================================================
-- VIEWS for convenience
-- ============================================================

-- Latest signal per symbol
create or replace view latest_signals as
select distinct on (symbol) *
from signals
order by symbol, created_at desc;

-- Active signals only
create or replace view active_signals as
select *
from signals
where status = 'ACTIVE'
order by created_at desc;

-- Recent news (last 24h)
create or replace view recent_news as
select *
from news
where created_at > now() - interval '24 hours'
order by created_at desc;

-- ============================================================
-- Done! 
-- ============================================================
-- After running this:
-- 1. Go to Settings > API to get your:
--    - Project URL (SUPABASE_URL)
--    - anon public key (SUPABASE_ANON_KEY)
--    - service_role secret (SUPABASE_SERVICE_KEY)
-- 2. Add these to your .env file
-- ============================================================
