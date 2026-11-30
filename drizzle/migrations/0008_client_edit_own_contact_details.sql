-- Let clients edit their own contact details from the profile page. Requires migrations 0000-0007.
--
-- Only the contact columns are writable: name, client code, date of birth, facility, program dates and care team
-- stay staff-only (as set in 0005). Rows are still created by staff/service role; a client can only update their own.

grant update (phone, email, address, emergency_name, emergency_relation, emergency_phone) on public.client_details to authenticated;

create policy "Users update own contact details" on public.client_details for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Keep self-entered values to a sane size.
alter table public.client_details
  add constraint client_details_contact_lengths check (
    char_length(phone) <= 40 and char_length(email) <= 254 and char_length(address) <= 200
    and char_length(emergency_name) <= 120 and char_length(emergency_relation) <= 60 and char_length(emergency_phone) <= 40
  );
