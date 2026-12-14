# Medical Representative Appointments — Development TODO

Last updated: 2026-12-14

## Phase 1 — Isolated MR portal and login modal
- [x] Add dedicated `/mr` entry route.
- [x] Bypass the hospital AppHeader, navigation, company modal, and hospital login redirect for all `/mr/*` routes.
- [x] Add a separate responsive MR portal layout.
- [x] Add the MR mobile-number login modal.
- [x] Validate the Indian 10-digit mobile number in the interface.
- [ ] Verify the route and layout in a running development build.
- [ ] Connect actual OTP delivery and verification (Phase 2).

## Phase 2 — MR identity and appointment configuration
- [x] Inspect the app's existing auth API and Supabase client configuration.
- [x] Identify the correct active Supabase project: `achatt` (`uxnxprdibvxttezreqww`).
- [x] Inspect existing `companies` and `users` schema and RLS policies.
- [x] Remove the two legacy MR master tables after checking dependencies.
- [x] Create the isolated MR appointment schema and indexes in Supabase.
- [x] Enable RLS and revoke direct `anon`/`authenticated` table access; grant server-side `service_role` access only.
- [x] Add the matching versioned SQL migration at `supabase/migrations/202612140001_create_mr_appointment_core.sql`.
- [ ] Implement approved MR identity and secure login/session handling.\n- [x] Add database-backed hospital app sessions with hashed opaque tokens, expiry, HttpOnly/SameSite cookies, session verification and revocation.\n- [x] Update hospital app shell to read verified server sessions instead of trusting localStorage authentication flags.\n- [x] Remove the saved-account quick-login authentication bypass (saved accounts now only prefill the email).\n- [ ] Verify all existing company/user routes derive identity from the server session rather than trusting request-supplied userId values.
- [ ] Confirm/configure Supabase phone OTP provider and SMS delivery before enabling OTP.\n- [ ] Run build/typecheck and end-to-end authentication regression tests; connector writes have not been locally compiled.
- [ ] Add the hospital appointment settings UI.
- [ ] Configure weekly availability, time range, slot duration, capacity, blocked dates, and hospital coordinates.
- [ ] Add a secure hospital-admin authorization mechanism for MR settings and approvals.

**Security blocker:** The current hospital login API only returns a user ID; it does not establish a verifiable server session. The `users` table is a separate custom email/password store, and Supabase Auth currently has zero users. Do not use localStorage identity or the existing sessionless sign-in response to authorize privileged MR settings or booking APIs. MR tables intentionally have no client-facing policies yet, so browser access remains denied until the server routes enforce authorization.

## Phase 3 — Appointment booking
- [ ] Calculate available dates and slots from saved settings.
- [ ] Implement appointment creation and cancellation.
- [ ] Enforce capacity atomically to prevent overbooking.
- [ ] Show the MR's upcoming and past appointments.

## Phase 4 — Geolocation check-in
- [ ] Request browser geolocation at check-in.
- [ ] Validate appointment ownership, status, and check-in window on the server.
- [ ] Validate GPS accuracy and distance from hospital coordinates.
- [ ] Prevent duplicate and concurrent check-ins at database level.
- [ ] Persist server-side check-in timestamp and location result.

## Phase 5 — End-to-end verification
- [ ] Test the complete MR journey on mobile and desktop.
- [ ] Test unauthorized access and cross-MR data isolation.
- [ ] Confirm existing hospital routes and authentication are unaffected.
- [ ] Run TypeScript, lint, and production build checks.

## Scope guard
Do not add doctor-specific schedules, payments, notifications, reports, QR check-in, multiple branches, or document uploads until the core workflow is working.
