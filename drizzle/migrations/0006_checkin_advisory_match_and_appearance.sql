-- Face-match hint on check-ins, and appearance settings saved to the account. Requires migrations 0000-0005.
--
-- IMPORTANT: advisory_score / advisory_status are computed on the USER'S DEVICE by comparing the check-in photo with
-- their baseline photo. They are a hint for staff and feedback for the user, not proof: a user could alter their own
-- values. The official outcome stays in `result` / `match_score`, which users still cannot set (they can only file a
-- check-in as 'Review'); only staff or a trusted server-side verification service can mark one 'Verified'.

alter table public.check_ins
  add column advisory_score integer check (advisory_score between 0 and 100),
  add column advisory_status text check (advisory_status in ('match', 'unclear', 'no_match', 'no_face', 'multiple_faces', 'no_baseline', 'error'));

-- Theme, text size and reduce-motion, so they follow the user to other devices.
alter table public.user_preferences
  add column appearance jsonb not null default '{}' check (octet_length(appearance::text) < 20000);
grant update (appearance) on public.user_preferences to authenticated;
