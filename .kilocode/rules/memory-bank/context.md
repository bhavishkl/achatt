# Memory Bank — Context

## Current state
Next.js 16 App Router app (dashboard shell at `/`, `/opd`, `/doctor`, `/attendance`, `/apt`, etc.) with Supabase backend. Root layout at `src/app/layout.tsx` includes `AppHeader` + navigation.

## Recent changes (2026-12-11)
Added standalone MR (Medical Representative) appointment page, completely outside the original app layout/header/nav, with local storage persistence (no database, no API route):

- `src/app/mr-appointment/layout.tsx` — standalone segment layout (dark bg, no AppHeader/nav/company context).
- `src/app/mr-appointment/page.tsx` — client page: MR name, company, phone number fields; today's date and day auto-filled; Check In button saves `{id, name, company, phone, date, day, checkedInAt}` to localStorage under key `mr_appointments`. Returning MRs are pre-filled with their last entry so they can just check in. Shows check-in history table and a Clear-all option.
- Page route: `/mr-appointment` (not added to AppHeader nav, per standalone requirement).

## Removed (superseded)
- `migrations/20261211_create_mr_appointments.sql`, `src/types/mr.ts`, `src/app/api/mr-appointments/route.ts` — DB/API approach removed per user request (local storage only).
- `schema.json` — reverted to end at the `appointments` table; valid JSON.
- `.kilocode/rules/memory-bank/context.md` (earlier DB version) — replaced by this file.

## Verification
- `tsc --noEmit`: clean
- `eslint src/app/mr-appointment`: clean
- `schema.json`: valid JSON

## Notes
- Data persists only in the browser's localStorage; not sent to a server. Clearing browser data clears check-ins.
