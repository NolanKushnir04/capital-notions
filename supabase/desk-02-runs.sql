-- Agent Desk, step 2: the job queue, report status, gates and event log.
-- Run once in the Supabase SQL editor, after desk-01-staff.sql.
--
-- Who writes what:
--   * Employees (signed in on /desk) only INSERT jobs: "start SFM",
--     "approve Gate 2 with these answers". They read everything else.
--   * The desk runner on the owner's PC uses the service-role key (which
--     bypasses row-level security) to pick up jobs and write back report
--     status, gate summaries and events.
--   * Only summaries live here. Never Bloomberg data, broker or BI notes,
--     transcripts or workbook contents.

-- Helpers (security definer so policies can check desk_staff without
-- running into desk_staff's own row-level security).
create or replace function public.is_desk_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.desk_staff where user_id = auth.uid());
$$;

create or replace function public.is_desk_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.desk_staff where user_id = auth.uid() and role = 'owner');
$$;

-- One row per report. The runner keeps it in step with TICKER/status.md.
create table if not exists public.desk_reports (
  ticker        text primary key check (ticker ~ '^[A-Z][A-Z0-9.\-]{0,9}$'),
  company       text,
  run_type      text not null default 'live' check (run_type in ('live', 'dry')),
  state         text not null default 'running'
                check (state in ('queued', 'running', 'at_gate', 'waiting_terminal',
                                 'paused', 'failed', 'done')),
  step          text not null default '1',         -- '1', '2a', '2b', '3' ... '7'
  step_label    text,                              -- e.g. 'Analyst at the terminal'
  pending_gate  smallint check (pending_gate between 1 and 4),
  rating        text check (rating in ('Buy', 'Hold', 'Sell')),
  price_target  numeric,
  price         numeric,
  price_date    date,
  note          text,                              -- one line: what happens next
  flag_count    integer not null default 0,
  started_by    uuid references auth.users (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Commands from the site. The runner takes the oldest queued job
-- (one job per ticker at a time).
create table if not exists public.desk_jobs (
  id            bigint generated always as identity primary key,
  ticker        text check (ticker is null or ticker ~ '^[A-Z][A-Z0-9.\-]{0,9}$'),
  command       text not null
                check (command in ('find_idea', 'start', 'continue', 'gate_decision',
                                   'pause', 're_price', 'publish')),
  payload       jsonb not null default '{}'::jsonb,  -- gate_decision: {gate, decision, answers, fixes}
  status        text not null default 'queued'
                check (status in ('queued', 'running', 'done', 'failed', 'cancelled')),
  requested_by  uuid not null references auth.users (id),
  requested_at  timestamptz not null default now(),
  started_at    timestamptz,
  finished_at   timestamptz,
  result        text,                               -- one-line outcome from the runner
  check (command = 'find_idea' or ticker is not null)
);
create index if not exists desk_jobs_queue_idx on public.desk_jobs (status, requested_at);

-- Gate summaries, written by the runner when a gate is reached.
create table if not exists public.desk_gates (
  id             bigint generated always as identity primary key,
  ticker         text not null references public.desk_reports (ticker) on delete cascade,
  gate           smallint not null check (gate between 1 and 4),
  status         text not null default 'pending'
                 check (status in ('pending', 'approved', 'denied')),
  decision_asked text not null,                     -- the decision, one or two lines
  files          jsonb not null default '[]'::jsonb, -- ["SFM pitch (2026-12-02).md", ...]
  flags          jsonb not null default '[]'::jsonb, -- ["Bear agent: ...", ...]
  analyst_items  jsonb not null default '[]'::jsonb, -- numbered items for the analyst
  look_first     text,
  presented_at   timestamptz not null default now(),
  decided_by     uuid references auth.users (id),
  decided_at     timestamptz,
  answers        text,
  fixes          text
);
create index if not exists desk_gates_ticker_idx on public.desk_gates (ticker, gate);

-- Who did what and when (approvals, starts, agent hand-offs).
create table if not exists public.desk_events (
  id        bigint generated always as identity primary key,
  ticker    text,
  at        timestamptz not null default now(),
  actor     text not null,                          -- staff name, or 'Desk runner'
  kind      text not null,                          -- 'request', 'handoff', 'gate', 'error' ...
  message   text not null
);
create index if not exists desk_events_at_idx on public.desk_events (at desc);

-- Row-level security
alter table public.desk_reports enable row level security;
alter table public.desk_jobs    enable row level security;
alter table public.desk_gates   enable row level security;
alter table public.desk_events  enable row level security;

drop policy if exists "desk_reports: staff read" on public.desk_reports;
create policy "desk_reports: staff read" on public.desk_reports
  for select to authenticated using (public.is_desk_staff());

drop policy if exists "desk_gates: staff read" on public.desk_gates;
create policy "desk_gates: staff read" on public.desk_gates
  for select to authenticated using (public.is_desk_staff());

drop policy if exists "desk_events: staff read" on public.desk_events;
create policy "desk_events: staff read" on public.desk_events
  for select to authenticated using (public.is_desk_staff());

drop policy if exists "desk_jobs: staff read" on public.desk_jobs;
create policy "desk_jobs: staff read" on public.desk_jobs
  for select to authenticated using (public.is_desk_staff());

-- Staff may queue jobs in their own name. Gate 4 decisions and Publish are
-- owner-only (pending the owner's confirmation; see PROGRESS.md).
drop policy if exists "desk_jobs: staff insert" on public.desk_jobs;
create policy "desk_jobs: staff insert" on public.desk_jobs
  for insert to authenticated
  with check (
    public.is_desk_staff()
    and requested_by = auth.uid()
    and status = 'queued'
    and (
      public.is_desk_owner()
      or (command <> 'publish'
          and not (command = 'gate_decision' and (payload->>'gate') = '4'))
    )
  );

-- Every queued job is logged as an event with the requester's name.
create or replace function public.desk_log_job()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  who text;
  what text;
begin
  select name into who from public.desk_staff where user_id = new.requested_by;
  what := case new.command
    when 'find_idea'     then 'asked the desk to find an idea'
    when 'start'         then 'started a report'
    when 'continue'      then 'asked the desk to continue'
    when 'pause'         then 'paused the report'
    when 're_price'      then 'asked for a re-price'
    when 'publish'       then 'asked to publish'
    when 'gate_decision' then
      case new.payload->>'decision' when 'approve' then 'approved' else 'denied' end
      || ' Gate ' || (new.payload->>'gate')
    else new.command end;
  insert into public.desk_events (ticker, actor, kind, message)
  values (new.ticker, coalesce(who, 'Unknown user'), 'request', what);
  return new;
end;
$$;

drop trigger if exists desk_jobs_log on public.desk_jobs;
create trigger desk_jobs_log after insert on public.desk_jobs
  for each row execute function public.desk_log_job();
