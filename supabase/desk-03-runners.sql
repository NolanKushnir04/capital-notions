-- Agent Desk, step 3: two runner machines (the owner's main PC and laptop).
-- Run once in the Supabase SQL editor, after desk-02-runs.sql.
-- Safe to run again: every change checks whether it is already there.
--
-- What it adds:
--   * desk_reports.machine: the machine a report lives on. Set the first
--     time a job for that ticker is taken; the report stays there to the end.
--   * desk_jobs.machine: which machine took the job.
--   * desk_runners: one row per machine, with a heartbeat, so /desk can
--     show whether each machine is online and what it is working on.
--   * desk_claim_job(machine): the only way a runner takes a job. It takes
--     at most one job at a time across both machines (a lock), so the two
--     runners can never start the same job or the same ticker twice.
--
-- Rules the claim follows:
--   * One run per machine at a time (p_max_running, default 1).
--   * A job for a ticker goes only to the machine that ticker lives on.
--     A ticker with no machine yet goes to whichever machine asks first.
--   * Never two running jobs for the same ticker.
--   * 'pause' jobs skip the one-run limit, so a pause reaches a busy
--     machine straight away (the runner then stops that ticker's run).
--   * Oldest job first.
--
-- Only the runner (service-role key) can call desk_claim_job. Staff on
-- /desk can read desk_runners but not change it.
--
-- Also (owner decision, 28 Dec 2026): Gate 4 is open to all staff;
-- Publish stays owner-only. Section 5 replaces the job insert policy.

-- 1. Columns
alter table public.desk_reports add column if not exists machine text
  check (machine is null or machine ~ '^[a-z0-9\-]{1,32}$');
alter table public.desk_jobs add column if not exists machine text
  check (machine is null or machine ~ '^[a-z0-9\-]{1,32}$');

-- 2. Runner machines
create table if not exists public.desk_runners (
  machine       text primary key check (machine ~ '^[a-z0-9\-]{1,32}$'),
  label         text,                              -- e.g. 'Main PC', 'Laptop'
  last_seen     timestamptz not null default now(),-- heartbeat, every poll
  current_job   bigint references public.desk_jobs (id) on delete set null,
  max_running   smallint not null default 1 check (max_running between 0 and 4),
  note          text                               -- e.g. 'usage limit hit, retrying 14:00'
);

alter table public.desk_runners enable row level security;

drop policy if exists "desk_runners: staff read" on public.desk_runners;
create policy "desk_runners: staff read" on public.desk_runners
  for select to authenticated using (public.is_desk_staff());

-- 3. Taking a job
create or replace function public.desk_claim_job(p_machine text, p_max_running int default 1)
returns setof public.desk_jobs
language plpgsql security definer set search_path = public as $$
declare
  j public.desk_jobs;
  running_here int;
begin
  -- One claim at a time across all runners; released when this call ends.
  perform pg_advisory_xact_lock(hashtext('desk_claim_job'));

  select count(*) into running_here
  from public.desk_jobs
  where machine = p_machine and status = 'running' and command <> 'pause';

  select dj.* into j
  from public.desk_jobs dj
  left join public.desk_reports r on r.ticker = dj.ticker
  where dj.status = 'queued'
    -- the ticker lives here, or has no machine yet (find_idea has no ticker)
    and (dj.ticker is null or r.machine is null or r.machine = p_machine)
    -- one run per machine, except a pause
    and (dj.command = 'pause' or running_here < p_max_running)
    -- never two running jobs for one ticker (a pause may join a running one)
    and (dj.ticker is null or dj.command = 'pause' or not exists (
          select 1 from public.desk_jobs o
          where o.ticker = dj.ticker and o.status = 'running'))
  order by (dj.command = 'pause') desc, dj.requested_at
  limit 1
  for update of dj skip locked;

  if not found then
    return;
  end if;

  update public.desk_jobs
  set status = 'running', started_at = now(), machine = p_machine
  where id = j.id
  returning * into j;

  -- Pin the ticker to this machine (creates the report row for a new ticker).
  if j.ticker is not null then
    insert into public.desk_reports (ticker, state, machine, started_by)
    values (j.ticker, 'running', p_machine, j.requested_by)
    on conflict (ticker) do update
      set machine = coalesce(public.desk_reports.machine, excluded.machine),
          updated_at = now();
  end if;

  update public.desk_runners
  set last_seen = now(),
      current_job = case when j.command = 'pause' then current_job else j.id end
  where machine = p_machine;

  return next j;
end;
$$;

-- Only the runner may take jobs.
revoke all on function public.desk_claim_job(text, int) from public;
revoke all on function public.desk_claim_job(text, int) from anon, authenticated;
grant execute on function public.desk_claim_job(text, int) to service_role;

-- 4. Register the two machines (names the runners will use).
insert into public.desk_runners (machine, label) values
  ('main-pc', 'Main PC'),
  ('laptop',  'Laptop')
on conflict (machine) do nothing;

-- 5. Gate 4 open to all staff; Publish stays owner-only.
--    (Replaces the policy from desk-02-runs.sql. Superseded the same day by
--    desk-04-analyst-layer.sql: Gate 4 decisions are owner-only again.)
drop policy if exists "desk_jobs: staff insert" on public.desk_jobs;
create policy "desk_jobs: staff insert" on public.desk_jobs
  for insert to authenticated
  with check (
    public.is_desk_staff()
    and requested_by = auth.uid()
    and status = 'queued'
    and (public.is_desk_owner() or command <> 'publish')
  );
