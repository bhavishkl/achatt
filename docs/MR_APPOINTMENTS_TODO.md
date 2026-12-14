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
- [x] Identify the database project connected in the available Supabase account list — blocked: only `queueit` and `dontque` are listed, and both are paused; neither is clearly identified as the `achatt` app's database.
- [ ] Confirm and activate the correct Supabase project before making schema changes.
- [ ] Inspect the target project's existing schema and Auth configuration.
- [ ] Create the minimum MR tables and indexes.
- [ ] Enable RLS and define explicit access policies.
- [ ] Implement approved MR identity and secure login/session handling.
- [ ] Add the minimum hospital appointment settings UI.
- [ ] Configure weekly availability, time range, slot duration, capacity, blocked dates, and hospital coordinates.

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
