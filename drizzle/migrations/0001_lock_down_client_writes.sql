-- Hardening: let signed-in users change only the columns they should.
-- Before this, the "own row" policies allowed editing ANY column, e.g. a user could set their own
-- balance / phase / financials_type, or insert messages that look like they came from the case manager.

-- Profiles: users may edit only their display name. Rows are created by the signup trigger (security definer).
revoke insert, update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;

-- Messages: users may send messages as themselves and mark received ones read, nothing else.
drop policy if exists "Users manage own messages" on public.messages;
create policy "Users read own messages" on public.messages for select to authenticated using (auth.uid() = user_id);
create policy "Users send own messages" on public.messages for insert to authenticated
  with check (auth.uid() = user_id and from_me = true);
create policy "Users mark own messages read" on public.messages for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke update on public.messages from authenticated;
grant update (read) on public.messages to authenticated;

-- Reminders: users may tick tasks off, not rewrite titles or due dates, and can't add or delete them.
-- (Staff or server functions with the service role create reminders.)
drop policy if exists "Users manage own reminders" on public.reminders;
create policy "Users read own reminders" on public.reminders for select to authenticated using (auth.uid() = user_id);
create policy "Users update own reminders" on public.reminders for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke insert, update, delete on public.reminders from authenticated;
grant update (completed, modified_by) on public.reminders to authenticated;
