# Memory Bank — Context

## Current state
Next.js 16 App Router app (dashboard shell at `/`, `/opd`, `/doctor`, `/attendance`, `/apt`, etc.) with Supabase backend. Root layout `src/app/layout.tsx` wraps all routes in `AppHeader`, which enforces login (redirects to `/login` unless authenticated).

## Recent changes (2026-12-11)
Added two standalone pages completely outside the original app layout/header/nav, both excluded from login:

### 1. `/mr-appointment` (earlier)
- Standalone MR check-in page with localStorage persistence.
- Fields: MR name, company, phone; today's date/day auto-filled.
- Pre-fills returning MRs from last saved entry.

### 2. `/mr-master` (new)
`src/app/mr-master/layout.tsx` — standalone segment layout (dark bg, no AppHeader/nav/company context).
`src/app/mr-master/page.tsx` — client page with:

**Controls (configurable, persisted to localStorage):**
- Daily check-in limit (0 = unlimited)
- Weekly availability — independent per-day toggles (Sun–Sat)
- Per-device duplicate restriction toggle

**Check-in form:** MR name, company, phone number; today's date/day auto-displayed.

**Validation on check-in (in order):**
1. Weekly availability — blocks if today's weekday is disabled
2. Daily limit — blocks if today's check-ins >= configured limit
3. Per-device duplicate — blocks if same device already checked in with this phone today (when enabled)
4. Duplicate lookup — blocks if same phone + same name + same company already checked in within last 30 days
5. 30-day cap — blocks if this phone already has 2+ check-ins in last 30 days

**Check-in history table** (most recent first, last 10) + Clear-all button. Data stored only in localStorage.

`src/components/AppHeader.tsx` — `PUBLIC_ROUTES = ["/mr-appointment", "/mr-master"]`. For these routes, AppHeader renders just the page (no header shell) and skips the `/login` redirect.

## Removed (superseded)
- `migrations/20261211_create_mr_appointments.sql`, `src/types/mr.ts`, `src/app/api/mr-appointments/route.ts` — DB/API approach removed per user request (local storage only).
- `schema.json` — reverted to end at the `appointments` table; valid JSON.

## Verification
- `tsc --noEmit`: clean
- `eslint` on AppHeader + mr-master pages: only pre-existing `setAuthState` effect notice in AppHeader (was in original code); no new errors/warnings.
- `schema.json`: valid JSON

## Notes
- Data persists only in the browser's localStorage; not sent to a server. Clearing browser data clears check-ins and config.
- Both pages accessible at `/mr-appointment` and `/mr-master` without signing in; no app header/navigation shown.
