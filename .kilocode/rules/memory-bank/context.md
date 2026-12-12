# Memory Bank — Context

## Current state
Next.js 16 App Router app (dashboard shell at `/`, `/opd`, `/doctor`, `/attendance`, `/apt`, etc.) with Supabase backend. Root layout `src/app/layout.tsx` wraps all routes in `AppHeader`, which enforces login (redirects to `/login` unless authenticated).

## Recent changes (2026-12-12)

### Deleted
- `/mr-appointment` page (`src/app/mr-appointment/`) — removed entirely per user request.

### `/mr-master` (standalone, not login-protected, Supabase backend)

**Files:**
- `src/app/mr-master/layout.tsx` — standalone segment layout (dark bg, no AppHeader/nav/company context).
- `src/app/mr-master/page.tsx` — client page.
- `migrations/20261212_create_mr_master_checkins.sql` — Supabase table `mr_master_checkins`.
- `src/app/api/mr-master-checkins/route.ts` — GET (list, optional `?deviceId=`) and POST (create with full server-side validation).
- `src/app/api/mr-master-checkins/[id]/route.ts` — DELETE a single check-in.

**Settings hidden by default — opened with Ctrl+M:**
- `settingsOpen` state toggled via `keydown` listener for `Ctrl + M`.
- Settings card renders only when `settingsOpen` is true.
- When settings open, each history-row shows a **Delete** button; hidden when settings closed.
- Controls: daily limit (0=unlimited), per-day weekly availability toggles (Sun–Sat), per-device duplicate toggle.

**Popup modal feedback for all errors/success:**
- Centered modal (`fixed inset-0 z-50`) with OK button; no inline banners.
- Error: red theme + error icon. Success: indigo theme + check icon.

**Check-in form:** MR name, company, phone number; today's date/day auto-displayed.

**Validation on check-in (client pre-check + server enforcement):**
1. Weekly availability — blocks if today's weekday disabled
2. Daily limit — blocks if today's check-ins >= configured limit
3. **Device-daily-unique** — one entry only per day from 1 device, even if phone number differs
4. Per-device duplicate — same phone + same device once per day (when enabled)
5. Duplicate lookup — same phone + same name + same company in last 30 days
6. 30-day cap — max 2 check-ins per phone number in last 30 days

**Check-in history table** (most recent first, last 10) + per-entry delete (settings open) + Clear-all (deletes all server records + resets config).

**Data persistence:** check-ins stored in Supabase `mr_master_checkins` table; settings in localStorage.

`src/components/AppHeader.tsx` — `PUBLIC_ROUTES = ["/mr-master"]`. For this route, AppHeader renders just the page (no header shell) and skips the `/login` redirect.

## Verification
- `tsc --noEmit`: clean
- `eslint` on AppHeader + mr-master pages + API routes: clean (only pre-existing `setAuthState` effect notice in AppHeader, from original code).
- `schema.json`: valid JSON (unchanged)

## Notes
- Page accessible at `/mr-master` without signing in; no app header/navigation shown.
- Run `migrations/20261212_create_mr_master_checkins.sql` against Supabase before using the page.
- Requires env vars `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (same as existing app).
