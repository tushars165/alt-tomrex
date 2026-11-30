-- Profiles: one row per auth user, auto-created on signup
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  display_name text not null default '',
  phase text not null default 'Phase 1',
  financials_type text not null default 'R',
  balance numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Users can read own profile" on public.profiles for select to authenticated using (auth.uid() = user_id);
create policy "Users can update own profile" on public.profiles for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Announcements: global, readable by every signed-in user
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  headline text not null,
  html text not null default '',
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.announcements to authenticated;
grant all on public.announcements to service_role;
alter table public.announcements enable row level security;
create policy "Authenticated users can read announcements" on public.announcements for select to authenticated using (true);

-- Reminders: per user
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null,
  due_at timestamptz not null,
  completed boolean not null default false,
  modified_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.reminders to authenticated;
grant all on public.reminders to service_role;
alter table public.reminders enable row level security;
create policy "Users manage own reminders" on public.reminders for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Messages: per user, single care-team thread
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  author text not null,
  body text not null,
  from_me boolean not null default false,
  read boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.messages to authenticated;
grant all on public.messages to service_role;
alter table public.messages enable row level security;
create policy "Users manage own messages" on public.messages for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- updated_at maintenance
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger announcements_updated_at before update on public.announcements for each row execute function public.set_updated_at();
create trigger reminders_updated_at before update on public.reminders for each row execute function public.set_updated_at();
create trigger messages_updated_at before update on public.messages for each row execute function public.set_updated_at();

-- On signup: create profile + starter reminders + welcome message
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
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Seed announcements so the UI is not empty
insert into public.announcements (headline, html, expires_at) values
  ('Visitation hours updated', '<p>Weekend visitation now runs <strong>10:00 AM – 3:00 PM</strong>. Visitors must be pre-registered.</p>', now() + interval '14 days'),
  ('Job fair this Thursday', '<p>Over <strong>20 employers</strong> will attend in the main hall.</p><ul><li>Bring your résumé</li><li>Dress professionally</li></ul>', now() + interval '5 days'),
  ('Kiosk maintenance window', '<p>Kiosks will be offline Sunday 1–3 AM.</p>', now() + interval '2 days');