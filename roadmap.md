# Roadmap — Database-Driven Refactor

## Phase 1 (in progress): Auth + core screens
- [ ] Enable email/password auth and Google sign-in (Lovable Cloud)
- [ ] Schema: profiles, announcements, reminders, messages (+ RLS, grants, seeds, signup trigger)
- [ ] Real sign-in page (email + Google), auth gate for app routes, sign-out hygiene
- [ ] Feature API layer (src/features/*/api) with TanStack Query hooks + mutations
- [ ] Wire screens: dashboard widgets, reminders, announcements, messages (loading/error/empty states)
- [ ] Verify: tests, build log, browser smoke test

## Phase 2 (later): agendas, check-ins, contracts, surveys, assessments
## Phase 3 (later): financials, wallet, resources, links, sanctions, settings
