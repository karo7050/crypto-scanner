-- ============================================================
-- FIX: 42501 permission denied for table signals
-- تاریخ: 2026-12-25
-- ============================================================
-- راهنما:
--   1. برو به: https://supabase.com/dashboard
--   2. پروژه رو انتخاب کن
--   3. از منوی چپ: SQL Editor -> New query
--   4. کل این فایل رو کپی و Paste کن
--   5. دکمه RUN رو بزن
--
-- این اسکریپت idempotent هست؛ یعنی اجرای مجددش بی‌خطره
-- و می‌تونی هر چند بار بخوای اجراش کنی.
-- ============================================================

-- دسترسی کامل برای service_role (اسکنر + داشبورد)
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- خواندن عمومی برای anon و authenticated (داشبورد سمت کلاینت)
grant select on all tables in schema public to anon, authenticated;

-- دسترسی برای جدول‌ها و sequence هایی که در آینده ساخته می‌شوند
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant select on tables to anon, authenticated;

-- دسترسی برای VIEW های موجود (latest_signals / active_signals / recent_news)
grant select on all tables in schema public to anon, authenticated;

-- ============================================================
-- بررسی نتیجه (اختیاری):
-- بعد از RUN، این کوئری را جدا اجرا کن و باید
-- برای جدول signals سطر grant داشته باشی:
--
--   select grantee, privilege_type
--   from information_schema.role_table_grants
--   where table_name = 'signals';
--
-- نتیجه مورد انتظار:
--   service_role | INSERT, SELECT, UPDATE, DELETE, ...
-- ============================================================
