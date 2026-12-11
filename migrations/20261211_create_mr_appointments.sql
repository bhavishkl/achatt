-- Migration: Create MR (Medical Representative) appointment and profile tables
-- Created: 2026-12-11
-- Used by the standalone /mr-appointment page (no company/app-layout dependency).

-- 1. MR profile: details entered once, keyed by unique phone number
CREATE TABLE IF NOT EXISTS public.mr_profiles (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone           text NOT NULL UNIQUE,
  name            text NOT NULL,
  email           text,
  qualification   text,
  registration_number text,
  clinic_hospital text,
  address         text,
  city            text,
  state           text,
  pincode         text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.mr_profiles IS 'Medical representative profiles - details entered once, looked up by phone';
COMMENT ON COLUMN public.mr_profiles.phone IS 'Unique lookup key for returning MRs';
COMMENT ON COLUMN public.mr_profiles.registration_number IS 'Medical council / state registration number';

CREATE INDEX IF NOT EXISTS idx_mr_profiles_phone ON public.mr_profiles(phone);

-- 2. MR appointments: one row per check-in, linked to the MR profile
CREATE TABLE IF NOT EXISTS public.mr_appointments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mr_profile_id   uuid NOT NULL REFERENCES public.mr_profiles(id) ON DELETE CASCADE,
  appointment_date date NOT NULL DEFAULT CURRENT_DATE,
  checked_in_at   timestamptz NOT NULL DEFAULT now(),
  purpose         text,
  notes           text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.mr_appointments IS 'MR check-in / appointment records saved in the database';
COMMENT ON COLUMN public.mr_appointments.checked_in_at IS 'Exact check-in timestamp';

CREATE INDEX IF NOT EXISTS idx_mr_appointments_profile ON public.mr_appointments(mr_profile_id);
CREATE INDEX IF NOT EXISTS idx_mr_appointments_date ON public.mr_appointments(appointment_date);
CREATE INDEX IF NOT EXISTS idx_mr_appointments_profile_date ON public.mr_appointments(mr_profile_id, appointment_date DESC);
