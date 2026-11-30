-- Contracts, community accounts (enrollments), wallet metadata + payment history, check-ins, baseline photos, resources,
-- and the private storage buckets for photos and files. Requires migrations 0000-0003.
--
-- SECURITY NOTES
--  * Card numbers and CVVs are NEVER stored here. payment_methods keeps display metadata only (brand, last 4, expiry,
--    billing address); the card itself must live with the payment provider. Users can edit the billing address or
--    remove a card, but cannot add one or record a payment: only the payment server (service role) can.
--  * Contracts, enrollments, payments, resources are staff-managed and read-only for users.
--  * Check-ins are insert-only for users and can only be created as 'Review' (no self-verification).

-- Contracts ----------------------------------------------------------------------------------------------------
create table public.contracts (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  assigned_on date not null default current_date
);
create table public.contract_goals (
  id text primary key default gen_random_uuid()::text,
  contract_id text not null references public.contracts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  description text not null,
  target_date date not null,
  achieved_date date
);
create table public.goal_steps (
  id text primary key default gen_random_uuid()::text,
  goal_id text not null references public.contract_goals(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null,
  status text not null default 'Not Started' check (status in ('Not Started', 'In Progress', 'Completed')),
  sort integer not null default 0
);
create index contracts_user_idx on public.contracts (user_id);
create index contract_goals_contract_idx on public.contract_goals (contract_id);
create index goal_steps_goal_idx on public.goal_steps (goal_id, sort);

-- Community accounts: enrollments and the services owed ---------------------------------------------------------
create table public.enrollments (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null references auth.users(id) on delete cascade,
  program text not null,
  sort integer not null default 0
);
create table public.enrollment_services (
  id text primary key default gen_random_uuid()::text,
  enrollment_id text not null references public.enrollments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  due numeric not null default 0 check (due >= 0),
  sort integer not null default 0
);
create index enrollments_user_idx on public.enrollments (user_id, sort);
create index enrollment_services_enrollment_idx on public.enrollment_services (enrollment_id, sort);

-- Wallet: card display metadata and payment history -------------------------------------------------------------
create table public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  brand text not null check (brand in ('Visa', 'Mastercard')),
  last4 text not null check (last4 ~ '^[0-9]{4}$'),
  exp text not null check (exp ~ '^[0-9]{2}/[0-9]{2}$'),
  zip text not null default '',
  address text not null default '',
  created_at timestamptz not null default now()
);
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id uuid references public.payment_methods(id) on delete set null,
  brand text not null,
  last4 text not null,
  principal numeric not null check (principal >= 0),
  fee numeric not null default 0 check (fee >= 0),
  auth_code text not null default '',
  txn_id text not null default '',
  items jsonb not null default '[]',      -- [{name, amount}]
  paid_at timestamptz not null default now()
);
create index payment_methods_user_idx on public.payment_methods (user_id);
create index payments_user_idx on public.payments (user_id, paid_at desc);

-- Check-ins and baseline photo ----------------------------------------------------------------------------------
create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  taken_at timestamptz not null default now(),
  lat numeric not null check (lat between -90 and 90),
  lng numeric not null check (lng between -180 and 180),
  accuracy numeric,
  match_score integer check (match_score between 0 and 100),
  result text not null default 'Review' check (result in ('Verified', 'Review')),
  photo_path text
);
create index check_ins_user_idx on public.check_ins (user_id, taken_at desc);
create table public.client_photos (
  user_id uuid primary key references auth.users(id) on delete cascade,
  path text not null,
  updated_at timestamptz not null default now()
);

-- Resources (metadata; files live in the private 'resources' bucket) ---------------------------------------------
create table public.resources (
  id uuid primary key default gen_random_uuid(),
  folder text not null default 'General',
  name text not null,
  file_type text not null default 'PDF' check (file_type in ('PDF', 'Word')),
  size_label text not null default '',
  storage_path text
);

-- Grants and row-level security ---------------------------------------------------------------------------------
grant select on public.contracts, public.contract_goals, public.goal_steps, public.enrollments, public.enrollment_services,
  public.payments, public.resources to authenticated;
grant select, delete on public.payment_methods to authenticated;
grant update (address, zip) on public.payment_methods to authenticated;
grant select, insert on public.check_ins to authenticated;
grant select, insert on public.client_photos to authenticated;
grant update (path, updated_at) on public.client_photos to authenticated;
grant all on public.contracts, public.contract_goals, public.goal_steps, public.enrollments, public.enrollment_services,
  public.payment_methods, public.payments, public.check_ins, public.client_photos, public.resources to service_role;

alter table public.contracts enable row level security;
alter table public.contract_goals enable row level security;
alter table public.goal_steps enable row level security;
alter table public.enrollments enable row level security;
alter table public.enrollment_services enable row level security;
alter table public.payment_methods enable row level security;
alter table public.payments enable row level security;
alter table public.check_ins enable row level security;
alter table public.client_photos enable row level security;
alter table public.resources enable row level security;

create policy "Users read own contracts" on public.contracts for select to authenticated using (auth.uid() = user_id);
create policy "Users read own goals" on public.contract_goals for select to authenticated using (auth.uid() = user_id);
create policy "Users read own steps" on public.goal_steps for select to authenticated using (auth.uid() = user_id);
create policy "Users read own enrollments" on public.enrollments for select to authenticated using (auth.uid() = user_id);
create policy "Users read own services" on public.enrollment_services for select to authenticated using (auth.uid() = user_id);
create policy "Users read own cards" on public.payment_methods for select to authenticated using (auth.uid() = user_id);
create policy "Users edit own card billing" on public.payment_methods for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users remove own cards" on public.payment_methods for delete to authenticated using (auth.uid() = user_id);
create policy "Users read own payments" on public.payments for select to authenticated using (auth.uid() = user_id);
create policy "Users read own check-ins" on public.check_ins for select to authenticated using (auth.uid() = user_id);
-- A check-in can only be filed for review: only staff or the verification service can mark one Verified.
create policy "Users file own check-ins for review" on public.check_ins for insert to authenticated
  with check (auth.uid() = user_id and result = 'Review' and match_score is null);
create policy "Users read own baseline photo" on public.client_photos for select to authenticated using (auth.uid() = user_id);
create policy "Users set own baseline photo" on public.client_photos for insert to authenticated with check (auth.uid() = user_id and path like auth.uid()::text || '/%');
create policy "Users replace own baseline photo" on public.client_photos for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id and path like auth.uid()::text || '/%');
create policy "Signed-in users read resources" on public.resources for select to authenticated using (true);

-- Storage: private buckets, each user confined to their own folder -----------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('checkin-photos', 'checkin-photos', false, 6291456, array['image/jpeg', 'image/png']),
  ('baseline-photos', 'baseline-photos', false, 6291456, array['image/jpeg', 'image/png']),
  ('resources', 'resources', false, null, null)
on conflict (id) do nothing;

create policy "Users upload own check-in photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'checkin-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users read own check-in photos" on storage.objects for select to authenticated
  using (bucket_id = 'checkin-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users upload own baseline photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'baseline-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users read own baseline photo file" on storage.objects for select to authenticated
  using (bucket_id = 'baseline-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users replace own baseline photo file" on storage.objects for update to authenticated
  using (bucket_id = 'baseline-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Signed-in users read resource files" on storage.objects for select to authenticated
  using (bucket_id = 'resources');

-- Starter data (contracts, enrollments, cards, payments). Run by the signup trigger and the backfill only. ---------
create or replace function public.seed_extra_demo_data(p_user uuid) returns void language plpgsql security definer set search_path = public as $$
declare
  c1 text := gen_random_uuid()::text; c2 text := gen_random_uuid()::text;
  g1 text := gen_random_uuid()::text; g2 text := gen_random_uuid()::text; g3 text := gen_random_uuid()::text;
  e1 text := gen_random_uuid()::text; e2 text := gen_random_uuid()::text; e3 text := gen_random_uuid()::text;
  k1 uuid := gen_random_uuid(); k2 uuid := gen_random_uuid();
begin
  if not exists (select 1 from public.contracts where user_id = p_user) then
    insert into public.contracts (id, user_id, name, assigned_on) values
      (c1, p_user, 'Substance Use Recovery Plan', current_date - 90), (c2, p_user, 'Employment Readiness Plan', current_date - 50);
    insert into public.contract_goals (id, contract_id, user_id, description, target_date, achieved_date) values
      (g1, c1, p_user, 'Maintain sobriety for 90 days', current_date + 2, null),
      (g2, c1, p_user, 'Complete relapse-prevention workbook', current_date - 30, current_date - 38),
      (g3, c2, p_user, 'Secure full-time employment', current_date + 45, null);
    insert into public.goal_steps (goal_id, user_id, text, status, sort) values
      (g1, p_user, 'Attend 3 NA meetings per week', 'In Progress', 1), (g1, p_user, 'Submit to random testing', 'In Progress', 2), (g1, p_user, 'Identify a sponsor', 'Completed', 3),
      (g2, p_user, 'Finish chapters 1–8', 'Completed', 1), (g2, p_user, 'Review with counselor', 'Completed', 2),
      (g3, p_user, 'Update résumé', 'Completed', 1), (g3, p_user, 'Apply to 5 jobs weekly', 'In Progress', 2), (g3, p_user, 'Mock interview with job coach', 'Not Started', 3);
  end if;

  if not exists (select 1 from public.enrollments where user_id = p_user) then
    insert into public.enrollments (id, user_id, program, sort) values
      (e1, p_user, 'Community Supervision', 1), (e2, p_user, 'Electronic Monitoring', 2), (e3, p_user, 'Restitution', 3);
    insert into public.enrollment_services (enrollment_id, user_id, name, due, sort) values
      (e1, p_user, 'Monthly Supervision Fee', 60, 1), (e1, p_user, 'Drug Testing', 25, 2),
      (e2, p_user, 'GPS Ankle Monitor', 105, 1), (e3, p_user, 'Court-Ordered Restitution', 2450.75, 1);
  end if;

  if not exists (select 1 from public.payment_methods where user_id = p_user) then
    insert into public.payment_methods (id, user_id, brand, last4, exp, zip, address) values
      (k1, p_user, 'Visa', '4242', '08/28', '62701', '12 Main St, Springfield, IL'),
      (k2, p_user, 'Mastercard', '5100', '11/27', '62702', '12 Main St, Springfield, IL');
    insert into public.payments (user_id, card_id, brand, last4, principal, fee, auth_code, txn_id, items, paid_at) values
      (p_user, k1, 'Visa', '4242', 60, 1.5, 'A81K2Q', 'MRD-7741203', '[{"name":"Monthly Supervision Fee","amount":60}]', now() - interval '30 days'),
      (p_user, k2, 'Mastercard', '5100', 130, 1.5, 'B22LX9', 'MRD-7799518', '[{"name":"GPS Ankle Monitor","amount":105},{"name":"Drug Testing","amount":25}]', now() - interval '9 days');
  end if;
end;
$$;
revoke all on function public.seed_extra_demo_data(uuid) from public, anon, authenticated;
grant execute on function public.seed_extra_demo_data(uuid) to service_role;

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
  return new;
end;
$$;

do $$
declare r record;
begin
  for r in select user_id from public.profiles loop
    perform public.seed_extra_demo_data(r.user_id);
  end loop;
end;
$$;
