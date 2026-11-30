-- Data for the Home dashboard and Agendas screens.
-- Staff-managed data (approvals, accounts, incidents, activity) is READ-ONLY for signed-in users; staff or
-- server functions with the service role write it. Users can only create/edit their own agenda requests.

-- Destinations a user can pick for a leave request (shared, read-only)
create table public.agenda_destinations (
  id text primary key,
  name text not null,
  address text not null default ''
);
grant select on public.agenda_destinations to authenticated;
grant all on public.agenda_destinations to service_role;
alter table public.agenda_destinations enable row level security;
create policy "Signed-in users read destinations" on public.agenda_destinations for select to authenticated using (true);

-- Agenda (leave) requests. id is text so the app can create ids client-side.
create table public.agendas (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null default 'Pending' check (status in ('Pending', 'Approved', 'Denied')),
  outbound jsonb not null default '{"mode":"","driver":"","vehicle":""}',
  return_leg jsonb not null default '{"mode":"","driver":"","vehicle":""}',
  destinations jsonb not null default '[]',
  comments text not null default '',
  logs jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_at > start_at)
);
create index agendas_user_start_idx on public.agendas (user_id, start_at);
grant select, insert on public.agendas to authenticated;
grant update (type, start_at, end_at, status, outbound, return_leg, destinations, comments, logs) on public.agendas to authenticated;
grant all on public.agendas to service_role;
alter table public.agendas enable row level security;
create policy "Users read own agendas" on public.agendas for select to authenticated using (auth.uid() = user_id);
-- New requests always start Pending: users cannot approve their own leave.
create policy "Users create own pending agendas" on public.agendas for insert to authenticated
  with check (auth.uid() = user_id and status = 'Pending');
-- Only Pending or Denied requests can be edited, and an edit resubmits them as Pending.
create policy "Users edit own open agendas" on public.agendas for update to authenticated
  using (auth.uid() = user_id and status in ('Pending', 'Denied'))
  with check (auth.uid() = user_id and status = 'Pending');
create trigger agendas_updated_at before update on public.agendas for each row execute function public.set_updated_at();

-- Positive incidents (awards) recorded by staff
create table public.positive_incidents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  award text not null,
  points integer not null default 0,
  description text not null default '',
  staff text not null default '',
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index positive_incidents_user_idx on public.positive_incidents (user_id, occurred_at desc);
grant select on public.positive_incidents to authenticated;
grant all on public.positive_incidents to service_role;
alter table public.positive_incidents enable row level security;
create policy "Users read own incidents" on public.positive_incidents for select to authenticated using (auth.uid() = user_id);

-- Activity feed (also drives the notification bell)
create table public.activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null,
  detail text not null default '',
  occurred_at timestamptz not null default now()
);
create index activity_user_idx on public.activity (user_id, occurred_at desc);
grant select on public.activity to authenticated;
grant all on public.activity to service_role;
alter table public.activity enable row level security;
create policy "Users read own activity" on public.activity for select to authenticated using (auth.uid() = user_id);

-- Account balances shown on Home (kind R = resident accounts, C = community fees)
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('R', 'C')),
  label text not null,
  balance numeric not null default 0,
  sort integer not null default 0
);
create index accounts_user_idx on public.accounts (user_id, kind, sort);
grant select on public.accounts to authenticated;
grant all on public.accounts to service_role;
alter table public.accounts enable row level security;
create policy "Users read own accounts" on public.accounts for select to authenticated using (auth.uid() = user_id);

-- Shared destinations
insert into public.agenda_destinations (id, name, address) values
  ('d1', 'Riverside Logistics', '1200 Riverside Dr, Springfield, IL 62701'),
  ('d2', 'St. Mary''s Clinic', '45 Oak St, Springfield, IL 62702'),
  ('d3', 'County Courthouse', '200 S 9th St, Springfield, IL 62701'),
  ('d4', 'Grace Community Church', '88 Elm Ave, Springfield, IL 62703'),
  ('d5', 'Lincoln Land Community College', '5250 Shepherd Rd, Springfield, IL 62794')
on conflict (id) do nothing;

-- Starter data for one user so the screens are not empty. Safe to run twice (each block skips if data exists).
-- Not callable by signed-in users: it is run by the signup trigger and by the backfill below.
create or replace function public.seed_demo_data(p_user uuid) returns void language plpgsql security definer set search_path = public as $$
declare
  kind_ text;
  d0 timestamptz := date_trunc('day', now());
  leg jsonb;
begin
  select financials_type into kind_ from public.profiles where user_id = p_user;
  kind_ := coalesce(kind_, 'R');

  if not exists (select 1 from public.agendas where user_id = p_user) then
    insert into public.agendas (id, user_id, type, start_at, end_at, status, outbound, return_leg, destinations, comments, logs)
    select p_user::text || '-' || v.n, p_user, v.type, d0 + v.day * interval '1 day' + v.sh * interval '1 hour', d0 + v.day * interval '1 day' + v.eh * interval '1 hour', v.status,
      jsonb_build_object('mode', v.mode, 'driver', '', 'vehicle', ''), jsonb_build_object('mode', v.mode, 'driver', '', 'vehicle', ''), to_jsonb(array[v.dest]), '',
      case when v.status = 'Pending'
        then jsonb_build_array(jsonb_build_object('at', d0 + (v.day - 3) * interval '1 day' + interval '10 hours', 'by', 'You', 'action', 'Request created'))
        else jsonb_build_array(
          jsonb_build_object('at', d0 + (v.day - 3) * interval '1 day' + interval '10 hours', 'by', 'You', 'action', 'Request created'),
          jsonb_build_object('at', d0 + (v.day - 2) * interval '1 day' + interval '14 hours', 'by', 'Officer Miller', 'action', 'Request ' || lower(v.status))) end
    from (values
      (1, 'Employment', -5, 8, 17, 'Approved', 'Public Transit', 'Riverside Logistics'),
      (2, 'Medical', -2, 13, 15, 'Approved', 'Facility Driver', 'St. Mary''s Clinic'),
      (3, 'Employment', 0, 13, 18, 'Approved', 'Public Transit', 'Riverside Logistics'),
      (4, 'Religious', 1, 9, 12, 'Pending', 'Walk', 'Grace Community Church'),
      (5, 'Court', 2, 8, 11, 'Denied', 'Facility Driver', 'County Courthouse'),
      (6, 'Education', 3, 17, 20, 'Pending', 'Personal Vehicle', 'Lincoln Land Community College'),
      (7, 'Employment', 12, 8, 17, 'Approved', 'Public Transit', 'Riverside Logistics')
    ) as v(n, type, day, sh, eh, status, mode, dest);
  end if;

  if not exists (select 1 from public.accounts where user_id = p_user) then
    if kind_ = 'C' then
      insert into public.accounts (user_id, kind, label, balance, sort) values
        (p_user, 'C', 'Supervision Fees Due', -60, 1), (p_user, 'C', 'Restitution Balance', -2450.75, 2), (p_user, 'C', 'Wallet', 42.10, 3);
    else
      insert into public.accounts (user_id, kind, label, balance, sort) values
        (p_user, 'R', 'Resident Trust', 1234.50, 1), (p_user, 'R', 'Savings', 320, 2), (p_user, 'R', 'Subsistence Owed', -85.25, 3);
    end if;
  end if;

  if not exists (select 1 from public.activity where user_id = p_user) then
    insert into public.activity (user_id, text, detail, occurred_at) values
      (p_user, 'Signed facility agreement', 'Agreement v3 accepted at kiosk K-02.', now() - interval '2 hours'),
      (p_user, 'Deposit posted $50.00', 'Family deposit via lobby kiosk.', now() - interval '1 day 6 hours'),
      (p_user, 'Attended CBT group', 'Attendance recorded by facilitator.', now() - interval '1 day 14 hours'),
      (p_user, 'Message from case manager', 'Reminder about pay stub submission.', now() - interval '2 days 10 hours');
  end if;

  if not exists (select 1 from public.positive_incidents where user_id = p_user) then
    insert into public.positive_incidents (user_id, award, points, occurred_at) values
      (p_user, 'Helped staff with orientation', 10, now() - interval '1 day'),
      (p_user, 'Perfect group attendance', 15, now() - interval '4 days');
  end if;
end;
$$;
revoke all on function public.seed_demo_data(uuid) from public, anon, authenticated;
grant execute on function public.seed_demo_data(uuid) to service_role;

-- New signups get the starter data too (same as migration 0000, plus the seed call).
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), split_part(new.email, '@', 1)));
  insert into public.reminders (user_id, title, due_at) values
    (new.id, 'Submit weekly pay stub', now() + interval '1 day'),
    (new.id, 'Urinalysis appointment', now() + interval '3 days'),
    (new.id, 'Pay supervision fee', now() + interval '6 days');
  insert into public.messages (user_id, author, body, from_me, read) values
    (new.id, 'Case Manager', 'Welcome to ALT-TOMREX! You can message your care team here any time.', false, false);
  perform public.seed_demo_data(new.id);
  return new;
end;
$$;

-- Backfill: give every existing user the starter data.
do $$
declare r record;
begin
  for r in select user_id from public.profiles loop
    perform public.seed_demo_data(r.user_id);
  end loop;
end;
$$;
