-- Agent Desk, step 1: who may use /desk.
-- Run once in the Supabase SQL editor. A Supabase Auth account alone does not
-- grant access; the user also needs a row here.

create table if not exists public.desk_staff (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  name       text not null,
  role       text not null default 'staff' check (role in ('owner', 'staff')),
  created_at timestamptz not null default now()
);

alter table public.desk_staff enable row level security;

-- Signed-in users can read only their own row (used for the access check).
drop policy if exists "desk_staff: read own row" on public.desk_staff;
create policy "desk_staff: read own row"
  on public.desk_staff for select
  to authenticated
  using (user_id = auth.uid());

-- No insert/update/delete policies: staff are added in the dashboard or SQL
-- editor only, e.g.
--   insert into public.desk_staff (user_id, name, role)
--   select id, 'Nolan', 'owner' from auth.users where email = 'you@example.com';
