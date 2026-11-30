-- Helpful links, profile details, saved preferences, compliance record, message groups, wizard options, audit log.
-- Requires migrations 0000-0004. Staff-managed data is read-only for signed-in users.

-- Helpful links (shared) -----------------------------------------------------------------------------------------
create table public.helpful_links (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'General',
  url text not null check (url ~* '^https?://'),   -- only web links: no javascript: or data: URLs
  sort integer not null default 0
);
grant select on public.helpful_links to authenticated;
grant all on public.helpful_links to service_role;
alter table public.helpful_links enable row level security;
create policy "Signed-in users read links" on public.helpful_links for select to authenticated using (true);
insert into public.helpful_links (name, category, url, sort) values
  ('988 Suicide & Crisis Lifeline', 'Hotline', 'https://988lifeline.org', 1),
  ('SAMHSA National Helpline', 'Hotline', 'https://www.samhsa.gov/find-help/national-helpline', 2),
  ('CareerOneStop Job Search', 'Employment', 'https://www.careeronestop.org', 3),
  ('Indeed Second-Chance Jobs', 'Employment', 'https://www.indeed.com', 4),
  ('211 Community Resources', 'Community Center', 'https://www.211.org', 5);

-- Profile details: staff-managed personal and program information (nothing is seeded: no made-up personal data) --------
create table public.client_details (
  user_id uuid primary key references auth.users(id) on delete cascade,
  client_code text not null default '',
  date_of_birth date,
  phone text not null default '',
  email text not null default '',
  address text not null default '',
  facility text not null default '',
  program_start date,
  expected_end date,
  case_manager text not null default '',
  counselor text not null default '',
  emergency_name text not null default '',
  emergency_relation text not null default '',
  emergency_phone text not null default ''
);
grant select on public.client_details to authenticated;
grant all on public.client_details to service_role;
alter table public.client_details enable row level security;
create policy "Users read own details" on public.client_details for select to authenticated using (auth.uid() = user_id);

-- Saved settings (marketing, payment preferences, card nicknames) so they follow the user across devices ---------------
create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  marketing jsonb not null default '{}' check (octet_length(marketing::text) < 20000),
  payments jsonb not null default '{}' check (octet_length(payments::text) < 20000),
  nicknames jsonb not null default '{}' check (octet_length(nicknames::text) < 20000),
  updated_at timestamptz not null default now()
);
grant select, insert on public.user_preferences to authenticated;
grant update (marketing, payments, nicknames) on public.user_preferences to authenticated;
grant all on public.user_preferences to service_role;
alter table public.user_preferences enable row level security;
create policy "Users read own preferences" on public.user_preferences for select to authenticated using (auth.uid() = user_id);
create policy "Users save own preferences" on public.user_preferences for insert to authenticated with check (auth.uid() = user_id);
create policy "Users update own preferences" on public.user_preferences for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create trigger user_preferences_updated_at before update on public.user_preferences for each row execute function public.set_updated_at();

-- Compliance agreement: the current text, and who accepted which version, and when ----------------------------------
create table public.compliance_documents (
  version text primary key,
  title text not null default 'Facility Agreement & Compliance Acknowledgment',
  body text not null,
  is_current boolean not null default false,
  published_at timestamptz not null default now()
);
create unique index compliance_one_current_idx on public.compliance_documents (is_current) where is_current;
grant select on public.compliance_documents to authenticated;
grant all on public.compliance_documents to service_role;
alter table public.compliance_documents enable row level security;
create policy "Signed-in users read the agreement" on public.compliance_documents for select to authenticated using (true);

create table public.compliance_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  version text not null references public.compliance_documents(version),
  accepted_at timestamptz not null default now(),
  unique (user_id, version)
);
grant select, insert on public.compliance_acceptances to authenticated;
grant all on public.compliance_acceptances to service_role;
alter table public.compliance_acceptances enable row level security;
create policy "Users read own acceptances" on public.compliance_acceptances for select to authenticated using (auth.uid() = user_id);
create policy "Users record own acceptance" on public.compliance_acceptances for insert to authenticated with check (auth.uid() = user_id);

insert into public.compliance_documents (version, body, is_current) values ('v1',
 E'By using this kiosk and web portal, I acknowledge that all activity is monitored and recorded for supervision and security purposes.\n\nI agree to abide by all facility rules, program requirements, and conditions of supervision. I understand that misuse of this system, including sharing credentials, may result in sanctions.\n\nI consent to electronic communication with my case manager and supervising officer through this portal.', true);

-- Message groups: separate threads (Case Manager, Treatment Desk, Admin) -------------------------------------------
create table public.message_groups (
  id text primary key,
  name text not null,
  sort integer not null default 0
);
grant select on public.message_groups to authenticated;
grant all on public.message_groups to service_role;
alter table public.message_groups enable row level security;
create policy "Signed-in users read message groups" on public.message_groups for select to authenticated using (true);
insert into public.message_groups (id, name, sort) values ('cm', 'Case Manager', 1), ('td', 'Treatment Desk', 2), ('ad', 'Admin', 3);

alter table public.messages add column group_id text not null default 'cm' references public.message_groups(id);
create index messages_group_idx on public.messages (user_id, group_id, created_at);

create or replace function public.seed_message_groups(p_user uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.messages where user_id = p_user and group_id = 'td') then
    insert into public.messages (user_id, group_id, author, body, from_me, read) values
      (p_user, 'td', 'Treatment Desk', 'Your next session is confirmed. Let us know if you need to reschedule.', false, false);
  end if;
  if not exists (select 1 from public.messages where user_id = p_user and group_id = 'ad') then
    insert into public.messages (user_id, group_id, author, body, from_me, read) values
      (p_user, 'ad', 'Front Desk', 'Your ID card is ready for pickup at the front desk.', false, true);
  end if;
end;
$$;
revoke all on function public.seed_message_groups(uuid) from public, anon, authenticated;
grant execute on function public.seed_message_groups(uuid) to service_role;

-- Agenda wizard dropdown options (shared) ----------------------------------------------------------------------------
create table public.agenda_options (
  kind text not null check (kind in ('purpose', 'transport', 'driver', 'vehicle')),
  label text not null,
  sort integer not null default 0,
  primary key (kind, label)
);
grant select on public.agenda_options to authenticated;
grant all on public.agenda_options to service_role;
alter table public.agenda_options enable row level security;
create policy "Signed-in users read agenda options" on public.agenda_options for select to authenticated using (true);
insert into public.agenda_options (kind, label, sort) values
  ('purpose', 'Employment', 1), ('purpose', 'Medical', 2), ('purpose', 'Court', 3), ('purpose', 'Religious', 4), ('purpose', 'Education', 5),
  ('transport', 'Personal Vehicle', 1), ('transport', 'Facility Driver', 2), ('transport', 'Public Transit', 3), ('transport', 'Walk', 4),
  ('driver', 'Facility Driver — R. Alvarez', 1), ('driver', 'Facility Driver — T. Nguyen', 2), ('driver', 'Sponsor — Mary Doe', 3),
  ('vehicle', '2016 Honda Civic (ABC-1234)', 1), ('vehicle', '2019 Ford F-150 (XYZ-9876)', 2);

-- Audit log: users can only append their own entries and read them back ---------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (char_length(action) between 1 and 200),
  staff_id text,
  created_at timestamptz not null default now()
);
create index audit_log_user_idx on public.audit_log (user_id, created_at desc);
grant select, insert on public.audit_log to authenticated;
grant all on public.audit_log to service_role;
alter table public.audit_log enable row level security;
create policy "Users read own audit entries" on public.audit_log for select to authenticated using (auth.uid() = user_id);
create policy "Users append own audit entries" on public.audit_log for insert to authenticated with check (auth.uid() = user_id);

-- New signups also get the extra message threads. ---------------------------------------------------------------------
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
  perform public.seed_more_demo_data(new.id);
  perform public.seed_extra_demo_data(new.id);
  perform public.seed_message_groups(new.id);
  return new;
end;
$$;

do $$
declare r record;
begin
  for r in select user_id from public.profiles loop
    perform public.seed_message_groups(r.user_id);
  end loop;
end;
$$;
