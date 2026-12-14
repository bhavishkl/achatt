# Medical Representative Appointments — Development TODO

Last updated: 2026-12-14

## Phase 1 — Isolated MR portal and login modal
- [x] Add dedicated `/mr` entry route and isolated portal.
- [x] Bypass the hospital shell for MR routes.
- [ ] Connect and verify MR OTP authentication.
- [ ] Verify the route in a running production build.

## Phase 2 — Hospital administration and MR identity
- [x] Create isolated MR appointment schema with RLS enabled and server-only table grants.
- [x] Add database-backed hospital sessions with hashed opaque tokens.
- [x] Add hospital-side MR administration page.
- [x] Add session-protected APIs for appointment settings and MR representative management.
- [x] Derive company scope from the verified server session in MR admin APIs.
- [x] Add special-date closures and exceptional opening hours.
- [ ] Introduce explicit hospital-admin roles (existing users table has no role column).
- [ ] Configure phone OTP provider and implement MR OTP send/verify/session flow.
- [ ] Run TypeScript, lint, production build and auth regression tests.

## Phase 3 — Appointment booking
- [x] Add public availability endpoint generating slots from weekly schedule/date overrides.
- [x] Return booked count and remaining capacity for each slot.
- [ ] Add atomic booking RPC and booking API after MR identity/session is implemented.
- [ ] Build MR appointment booking UI.
- [ ] Build MR upcoming and past appointment list.
- [ ] Add cancellation with capacity release.

## Phase 4 — Geolocation check-in
- [ ] Request browser geolocation at check-in.
- [ ] Validate appointment ownership, status, check-in window, GPS accuracy and geofence on server.
- [ ] Prevent duplicate/concurrent check-ins at database level.

## Phase 5 — End-to-end verification
- [ ] Test MR journey on mobile and desktop.
- [ ] Test unauthorized access and cross-company/cross-MR isolation.
- [ ] Confirm existing hospital routes remain functional.

## Security follow-up
Supabase has reported 18 existing public tables with RLS disabled (patient, billing, OPD, IPD and medicines data). Do not enable RLS blindly: first design and test policies that preserve the app's existing server access model.

## Scope guard
No doctor-specific schedules, payments, notifications, reports, QR check-in, multiple branches, or document uploads until core booking and check-in works.
