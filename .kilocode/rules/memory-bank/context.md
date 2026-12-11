# Memory Bank — Context

## Current state
Next.js 16 App Router app (Next.js dashboard shell at `/`, `/opd`, `/doctor`, `/attendance`, `/apt`, etc.) with Supabase backend (`src/lib/supabaseAdmin.ts` server client, service role). Existing `appointments` table serves OP queue appointments.

## Recent changes (2026-12-11)
Added standalone MR (Medical Representative) appointment feature, completely outside the app dashboard layout/nav:

- `migrations/20261211_create_mr_appointments.sql` — new tables `mr_profiles` (phone-keyed profile entered once) and `mr_appointments` (one row per check-in, linked to profile). No company dependency; works standalone.
- `src/types/mr.ts` — `MrProfile`, `MrAppointment`, `MrLookupResult`, `MrCheckInResult` types.
- `src/app/api/mr-appointments/route.ts` — `GET ?phone=` (lookup profile + history) and `POST` (upsert profile by phone + insert check-in) using `supabaseAdmin`.
- `src/app/mr-appointment/layout.tsx` — standalone layout (no AppHeader / nav / company context).
- `src/app/mr-appointment/page.tsx` — client page: phone lookup → first-time registration form or returning-MR welcome → check-in saved to DB → check-in history + check-in again.
- `schema.json` — documented `mr_profiles` and `mr_appointments` tables.

Page: `/mr-appointment` (not added to AppHeader nav, per "completely out of the original app layout" requirement).

## Verification
- `tsc --noEmit`: clean
- `eslint` on new files: clean
- `schema.json`: valid JSON

## Notes
- Requires Supabase env vars `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (same as existing app).
- Migration SQL must be run against the Supabase database before the page can write data.
