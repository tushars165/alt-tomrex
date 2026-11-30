-- Sanctions, the resident account ledger, surveys and assessments.
-- Staff-managed data (sanctions, accounts, transactions, survey/assessment definitions) is READ-ONLY for signed-in
-- users. Users may only submit their own survey and assessment responses (insert-only, never edited or deleted).
-- Requires migrations 0000-0002.

-- Sanctions ----------------------------------------------------------------------------------------------------
create table public.sanctions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scope text not null check (scope in ('federal', 'in_house')),
  type text not null,
  imposed_at timestamptz not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index sanctions_user_idx on public.sanctions (user_id, scope, imposed_at desc);
grant select on public.sanctions to authenticated;
grant all on public.sanctions to service_role;
alter table public.sanctions enable row level security;
create policy "Users read own sanctions" on public.sanctions for select to authenticated using (auth.uid() = user_id);

-- Resident accounts: open/closed flag, and a ledger whose total keeps accounts.balance correct ----------------------
alter table public.accounts add column is_open boolean not null default true;

create table public.account_transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  occurred_at timestamptz not null default now(),
  description text not null,
  debit numeric not null default 0 check (debit >= 0),
  credit numeric not null default 0 check (credit >= 0)
);
create index account_transactions_account_idx on public.account_transactions (account_id, occurred_at);
grant select on public.account_transactions to authenticated;
grant all on public.account_transactions to service_role;
alter table public.account_transactions enable row level security;
create policy "Users read own transactions" on public.account_transactions for select to authenticated using (auth.uid() = user_id);

create or replace function public.refresh_account_balance() returns trigger language plpgsql security definer set search_path = public as $$
declare acct uuid := coalesce(new.account_id, old.account_id);
begin
  update public.accounts
     set balance = coalesce((select sum(credit - debit) from public.account_transactions where account_id = acct), 0)
   where id = acct;
  return null;
end;
$$;
create trigger account_transactions_balance after insert or update or delete on public.account_transactions
  for each row execute function public.refresh_account_balance();

-- Surveys and assessments: shared definitions + each user's own responses ---------------------------------------------
create table public.surveys (
  id text primary key,
  title text not null,
  due_date date,
  fields jsonb not null default '[]'   -- [{id,label,type,required,options?}]
);
grant select on public.surveys to authenticated;
grant all on public.surveys to service_role;
alter table public.surveys enable row level security;
create policy "Signed-in users read surveys" on public.surveys for select to authenticated using (true);

create table public.survey_responses (
  user_id uuid not null references auth.users(id) on delete cascade,
  survey_id text not null references public.surveys(id) on delete cascade,
  answers jsonb not null,
  submitted_at timestamptz not null default now(),
  primary key (user_id, survey_id)
);
grant select, insert on public.survey_responses to authenticated;
grant all on public.survey_responses to service_role;
alter table public.survey_responses enable row level security;
create policy "Users read own survey responses" on public.survey_responses for select to authenticated using (auth.uid() = user_id);
create policy "Users submit own survey responses" on public.survey_responses for insert to authenticated with check (auth.uid() = user_id);

create table public.assessments (
  id text primary key,
  title text not null,
  questions jsonb not null default '[]'  -- [{id,text,subscale}]
);
grant select on public.assessments to authenticated;
grant all on public.assessments to service_role;
alter table public.assessments enable row level security;
create policy "Signed-in users read assessments" on public.assessments for select to authenticated using (true);

create table public.assessment_responses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  assessment_id text not null references public.assessments(id) on delete cascade,
  responses jsonb not null,               -- {questionId: 1..5}
  submitted_at timestamptz not null default now()
);
create index assessment_responses_user_idx on public.assessment_responses (user_id, assessment_id, submitted_at desc);
grant select, insert on public.assessment_responses to authenticated;
grant all on public.assessment_responses to service_role;
alter table public.assessment_responses enable row level security;
create policy "Users read own assessment responses" on public.assessment_responses for select to authenticated using (auth.uid() = user_id);
create policy "Users submit own assessment responses" on public.assessment_responses for insert to authenticated with check (auth.uid() = user_id);

-- Shared definitions (starter content) -----------------------------------------------------------------------------
insert into public.surveys (id, title, due_date, fields) values
  ('sv1', 'Monthly Wellness Check', current_date + 5, '[
    {"id":"mood","label":"Describe your week","type":"text","required":true},
    {"id":"sleep","label":"Average hours of sleep","type":"numeric","required":true},
    {"id":"lastVisit","label":"Last doctor visit","type":"date"},
    {"id":"wake","label":"Usual wake-up time","type":"time"},
    {"id":"meds","label":"Taking prescribed medication","type":"checkbox"},
    {"id":"satisfaction","label":"Satisfaction with program","type":"dropdown","required":true,"options":["Very satisfied","Satisfied","Neutral","Dissatisfied"]}
  ]'::jsonb),
  ('sv2', 'Housing Plan Survey', current_date + 12, '[
    {"id":"housing","label":"Planned housing after release","type":"dropdown","required":true,"options":["Facility","Family","Rental","Shelter"]},
    {"id":"moveDate","label":"Planned move date","type":"date","required":true},
    {"id":"rent","label":"Expected monthly rent ($)","type":"numeric"}
  ]'::jsonb)
on conflict (id) do nothing;

insert into public.assessments (id, title, questions) values
  ('as1', 'Reentry Readiness Inventory', '[
    {"id":"q1","text":"I feel confident handling stress without substances.","subscale":"Coping"},
    {"id":"q2","text":"I can calm myself when I get angry.","subscale":"Coping"},
    {"id":"q3","text":"I have healthy ways to deal with problems.","subscale":"Coping"},
    {"id":"q4","text":"I have people I can rely on for support.","subscale":"Support"},
    {"id":"q5","text":"My family encourages my progress.","subscale":"Support"},
    {"id":"q6","text":"I can ask for help when I need it.","subscale":"Support"},
    {"id":"q7","text":"I have a clear plan for employment.","subscale":"Readiness"},
    {"id":"q8","text":"I know where I will live after release.","subscale":"Readiness"},
    {"id":"q9","text":"I understand my supervision conditions.","subscale":"Readiness"},
    {"id":"q10","text":"I believe I can avoid reoffending.","subscale":"Readiness"},
    {"id":"q11","text":"I avoid people who pressure me into trouble.","subscale":"Coping"},
    {"id":"q12","text":"I feel hopeful about my future.","subscale":"Support"}
  ]'::jsonb)
on conflict (id) do nothing;

-- Per-user starter data: sanctions and the resident ledger. Run by the signup trigger and the backfill below only. -----
create or replace function public.seed_more_demo_data(p_user uuid) returns void language plpgsql security definer set search_path = public as $$
declare d0 timestamptz := date_trunc('day', now());
begin
  if not exists (select 1 from public.sanctions where user_id = p_user) then
    insert into public.sanctions (user_id, scope, type, imposed_at, expires_at) values
      (p_user, 'federal', 'Loss of Pass Privileges', d0 - interval '10 days', d0 + interval '20 days'),
      (p_user, 'federal', 'Extra Duty', d0 - interval '40 days', d0 - interval '10 days'),
      (p_user, 'in_house', 'Curfew Restriction', d0 - interval '5 days', d0 + interval '9 days'),
      (p_user, 'in_house', 'Phone Privileges Suspended', d0 - interval '2 days', d0 + interval '5 days');
  end if;

  -- A closed account, only for residential users that already have their open ones.
  if exists (select 1 from public.accounts where user_id = p_user and kind = 'R')
     and not exists (select 1 from public.accounts where user_id = p_user and kind = 'R' and label = 'Intake Deposit') then
    insert into public.accounts (user_id, kind, label, balance, sort, is_open) values (p_user, 'R', 'Intake Deposit', 0, 4, false);
  end if;

  insert into public.account_transactions (account_id, user_id, occurred_at, description, debit, credit)
  select a.id, p_user, now() - v.days * interval '1 day', v.descr, v.debit, v.credit
  from (values
    ('Resident Trust', 20, 'Opening deposit', 0, 1000), ('Resident Trust', 12, 'Commissary', 45.5, 0),
    ('Resident Trust', 5, 'Payroll — Riverside Logistics', 0, 380), ('Resident Trust', 2, 'Bus pass', 100, 0),
    ('Savings', 15, 'Mandatory savings', 0, 200), ('Savings', 1, 'Mandatory savings', 0, 120),
    ('Subsistence Owed', 3, 'Weekly subsistence', 85.25, 0),
    ('Intake Deposit', 60, 'Deposit', 0, 50), ('Intake Deposit', 40, 'Refund to trust', 50, 0)
  ) as v(label, days, descr, debit, credit)
  join public.accounts a on a.user_id = p_user and a.kind = 'R' and a.label = v.label
  where not exists (select 1 from public.account_transactions t where t.account_id = a.id);
end;
$$;
revoke all on function public.seed_more_demo_data(uuid) from public, anon, authenticated;
grant execute on function public.seed_more_demo_data(uuid) to service_role;

-- New signups get everything (same as 0002, plus the new seed).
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
  return new;
end;
$$;

-- Backfill existing users.
do $$
declare r record;
begin
  for r in select user_id from public.profiles loop
    perform public.seed_more_demo_data(r.user_id);
  end loop;
end;
$$;
