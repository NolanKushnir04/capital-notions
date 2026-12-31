-- Track record: one closing price per ticker per trading day.
-- Run once in the Supabase SQL editor. Safe to run again.
--
-- Filled by the daily job (app/api/cron/prices) and, for days before the job
-- existed, by scripts/import-closes.mjs. Read by /track-record.
-- Row level security is on with no policies, so only the server (service-role
-- key) can read or write it.

create table if not exists public.daily_closes (
  ticker      text not null check (ticker ~ '^[A-Z0-9.\-]{1,12}$'),
  day         date not null,
  close       numeric not null check (close > 0),
  source      text not null,                       -- 'finnhub' or 'import'
  recorded_at timestamptz not null default now(),
  primary key (ticker, day)
);

alter table public.daily_closes enable row level security;
revoke all on public.daily_closes from anon, authenticated;
grant select, insert, update, delete on public.daily_closes to service_role;
