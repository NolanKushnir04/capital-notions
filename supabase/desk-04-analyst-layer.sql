-- Agent Desk, step 4: the analyst layer at Gate 4 (owner decision, 28 Dec 2026).
-- Run once in the Supabase SQL editor, after desk-03-runners.sql.
-- Safe to run again.
--
-- Who does what at Gate 4:
--   * The analyst who started the report (desk_reports.started_by) writes
--     its analyst layer on /desk: their rating and target, "Where we differ",
--     Analyst Notes and the Analyst Review. It reaches the runner as an
--     'analyst_layer' job; the Desk lead formats it into the report word
--     for word and re-presents Gate 4.
--   * Only the owner approves or denies Gate 4, and only the owner publishes.
--   * The owner may also write the layer (e.g. for their own reports).

-- 1. The new command
alter table public.desk_jobs drop constraint if exists desk_jobs_command_check;
alter table public.desk_jobs add constraint desk_jobs_command_check
  check (command in ('find_idea', 'start', 'continue', 'gate_decision',
                     'pause', 're_price', 'publish', 'analyst_layer'));

-- 2. Who may queue what (replaces the policy from desk-03-runners.sql)
drop policy if exists "desk_jobs: staff insert" on public.desk_jobs;
create policy "desk_jobs: staff insert" on public.desk_jobs
  for insert to authenticated
  with check (
    public.is_desk_staff()
    and requested_by = auth.uid()
    and status = 'queued'
    and (
      public.is_desk_owner()
      -- anyone: every command except Publish, Gate 4 decisions and the layer
      or (command not in ('publish', 'analyst_layer')
          and not (command = 'gate_decision' and (payload->>'gate') = '4'))
      -- the analyst layer: only the analyst who started the report
      or (command = 'analyst_layer' and exists (
            select 1 from public.desk_reports r
            where r.ticker = desk_jobs.ticker and r.started_by = auth.uid()))
    )
  );

-- 3. Activity log wording for the new command (same function as desk-02, one line added)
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
    when 'analyst_layer' then 'submitted the analyst layer'
    when 'gate_decision' then
      case new.payload->>'decision' when 'approve' then 'approved' else 'denied' end
      || ' Gate ' || (new.payload->>'gate')
    else new.command end;
  insert into public.desk_events (ticker, actor, kind, message)
  values (new.ticker, coalesce(who, 'Unknown user'), 'request', what);
  return new;
end;
$$;
