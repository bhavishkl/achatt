# Memory Bank — Context

## Current state
Next.js 16 App Router app (dashboard shell at `/`, `/opd`, `/doctor`, `/attendance`, `/apt`, etc.) with Supabase backend. Root layout `src/app/layout.tsx` wraps all routes in `AppHeader`, which enforces login (redirects to `/login` unless authenticated).

## Recent changes (2026-12-12)

### Deleted
- `/mr-appointment` page (`src/app/mr-appointment/`) — removed entirely per user request.

### `/mr-master` (standalone, not login-protected, Supabase backend)

**Files:**
- `src/app/mr-master/layout.tsx` — standalone segment layout (dark bg, no AppHeader/nav/company context).
- `src/app/mr-master/page.tsx` — client page with IST time, GPS geolocation, modal feedback.
- `migrations/20261212_create_mr_master_checkins.sql` — Supabase table `mr_master_checkins`.
- `migrations/20261212_create_mr_master_config.sql` — Supabase table `mr_master_config` (NEW — settings stored in DB).
- `src/app/api/mr-master-checkins/route.ts` — GET/POST with full server-side validation including geolocation distance check.
- `src/app/api/mr-master-checkins/[id]/route.ts` — DELETE a single check-in.
- `src/app/api/mr-master-config/route.ts` — GET/PUT config (NEW — replaces localStorage).

**Settings stored in Supabase (not localStorage):**
- Config loaded from `/api/mr-master-config` on mount.
- Saved via PUT to `/api/mr-master-config` when "Save settings" clicked.
- Clear-all resets config to defaults via API.

**Settings hidden by default — opened with Ctrl+M:**
- `settingsOpen` toggled via `keydown` listener for `Ctrl + M`.
- When settings open, each history-row shows a **Delete** button; hidden when closed.

**Popup modal feedback for all errors/success:**
- Centered modal (`fixed inset-0 z-50`) with OK button; no inline banners.
- Error: red theme. Success: indigo theme.

**Removed:** "Restrictions applied:" tip line.

**Time — Indian Standard Time (UTC+5:30), 12-hour display:**
- All times computed from IST (not system local time).
- Displayed in 12-hour format (e.g. "08:35 AM") on form and history table.
- 24-hour format used internally for start-time comparison.

**Form shows:** availability (Open/Closed + day) and check-in start time (IST).

**History:** lists entries from the last 30 days.

**Check-in form:** MR name, company, phone number; today's date/day/IST time auto-displayed.

**Validation on check-in (client pre-check + server enforcement):**
1. Weekly availability — blocks if today's weekday disabled
2. Check-in start time — blocks if current IST time before configured start time
3. Daily limit — blocks if today's check-ins >= configured limit
4. Device-daily-unique — one entry per device per day, even if phone differs
5. Per-device duplicate — same phone + same device once per day (when enabled)
6. Duplicate lookup — same phone + name + company in last 30 days
7. 30-day cap — max 2 check-ins per phone number in last 30 days
8. Geolocation — if allowed lat/long configured, prompts for GPS permission on check-in; blocks if user is beyond configured radius (default 100m)

**Settings (Ctrl+M):** daily limit, check-in start time (time input), weekly availability per day, per-device duplicate toggle, geolocation (allowed latitude, allowed longitude, radius in meters, "Use my current location" button that prompts GPS).

**Data persistence:** check-ins stored in Supabase `mr_master_checkins`; config stored in Supabase `mr_master_config`; device ID in localStorage.

`src/components/AppHeader.tsx` — `PUBLIC_ROUTES = ["/mr-master"]`. Page renders without app header/nav and skips `/login` redirect.

## Verification
- `tsc --noEmit`: clean
- `eslint` on AppHeader + mr-master pages + API routes: clean (only pre-existing `setAuthState` effect notice in AppHeader, from original code).
- `schema.json`: valid JSON (unchanged)

## Notes
- Page accessible at `/mr-master` without signing in; no app header/navigation.
- Run both migration SQL files against Supabase before using the page.
- Requires env vars `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
- Geolocation requires HTTPS (or localhost) for `navigator.geolocation` to work.
