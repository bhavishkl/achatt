# Memory Bank — Context

## Current state
Next.js 16 App Router app (dashboard shell at `/`, `/opd`, `/doctor`, `/attendance`, `/apt`, etc.) with Supabase backend. Root layout `src/app/layout.tsx` wraps all routes in `AppHeader`, which enforces login (redirects to `/login` unless authenticated).

## Recent changes (2026-12-11)
Added standalone MR (Medical Representative) appointment page at `/mr-appointment`, completely outside the original app layout/header/nav, with local storage persistence (no database, no API route), and excluded from the login requirement:

- `src/app/mr-appointment/layout.tsx` — standalone segment layout (dark bg, no AppHeader/nav/company context).
- `src/app/mr-appointment/page.tsx` — client page: MR name, company, phone number fields; today's date and day auto-filled; Check In button saves `{id, name, company, phone, date, day, checkedInAt}` to localStorage under key `mr_appointments`. Returning MRs are pre-filled with their last entry so they can just check in. Shows check-in history table and a Clear-all option.
- `src/components/AppHeader.tsx` — added module-level `PUBLIC_ROUTES = ["/mr-appointment"]`. For public routes, AppHeader renders `<>{children}</>` (no header shell) and skips the `/login` redirect, so the page is NOT protected by login.
- Page route: `/mr-appointment` (not added to AppHeader nav, per standalone requirement).

## Removed (superseded)
- `migrations/20261211_create_mr_appointments.sql`, `src/types/mr.ts`, `src/app/api/mr-appointments/route.ts` — DB/API approach removed per user request (local storage only).
- `schema.json` — reverted to end at the `appointments` table; valid JSON.

## Verification
- `tsc --noEmit`: clean
- `eslint` on AppHeader + mr-appointment: only pre-existing `setAuthState` effect warning (was in original code, not introduced here); no new errors/warnings.
- `schema.json`: valid JSON

## Notes
- Data persists only in the browser's localStorage; not sent to a server. Clearing browser data clears check-ins.
- Page is accessible at `/mr-appointment` without signing in and shows no app header/navigation.
