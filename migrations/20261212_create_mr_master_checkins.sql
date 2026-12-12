-- Migration: Create MR Master check-in entries table
-- Created: 2026-12-12
-- Backend storage for /mr-master standalone page entries.

CREATE TABLE IF NOT EXISTS public.mr_master_checkins (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id     text        NOT NULL,
  name          text        NOT NULL,
  company       text        NOT NULL,
  phone         text        NOT NULL,
  date          date        NOT NULL DEFAULT CURRENT_DATE,
  day           text        NOT NULL,
  checked_in_at timestamptz NOT NULL DEFAULT now(),
  created_at    timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.mr_master_checkins IS 'MR Master check-in entries (standalone page, no auth)';
COMMENT ON COLUMN public.mr_master_checkins.device_id IS 'Browser device id (localStorage), used for per-device daily uniqueness';
COMMENT ON COLUMN public.mr_master_checkins.checked_in_at IS 'Exact check-in timestamp';

CREATE INDEX IF NOT EXISTS idx_mr_master_checkins_device_date
  ON public.mr_master_checkins(device_id, date);
CREATE INDEX IF NOT EXISTS idx_mr_master_checkins_phone_date
  ON public.mr_master_checkins(phone, date);
CREATE INDEX IF NOT EXISTS idx_mr_master_checkins_date
  ON public.mr_master_checkins(date DESC);
