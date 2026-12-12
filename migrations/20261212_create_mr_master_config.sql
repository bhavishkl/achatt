-- Migration: Create MR Master config table
-- Created: 2026-12-12
-- Stores MR Master page settings (daily limit, weekly availability, geolocation, etc.) in Supabase.

CREATE TABLE IF NOT EXISTS public.mr_master_config (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  config_key             text NOT NULL DEFAULT 'mr_master_config' UNIQUE,
  daily_limit            integer NOT NULL DEFAULT 5,
  weekly_availability    boolean[] NOT NULL DEFAULT '{true,true,true,true,true,true,true}',
  per_device_duplicate   boolean NOT NULL DEFAULT true,
  checkin_start_time     text NOT NULL DEFAULT '09:00',
  allowed_latitude       double precision,
  allowed_longitude      double precision,
  geolocation_radius_meters integer NOT NULL DEFAULT 100,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.mr_master_config IS 'MR Master page settings - stored in Supabase instead of localStorage';
COMMENT ON COLUMN public.mr_master_config.config_key IS 'Unique key to identify the config row (single global config)';
COMMENT ON COLUMN public.mr_master_config.weekly_availability IS 'Array of 7 booleans (index 0 = Sunday … 6 = Saturday)';
COMMENT ON COLUMN public.mr_master_config.checkin_start_time IS 'Check-in start time in 24-hour IST format (HH:mm)';
COMMENT ON COLUMN public.mr_master_config.geolocation_radius_meters IS 'Allowed radius in meters from allowed location';

CREATE INDEX IF NOT EXISTS idx_mr_master_config_key ON public.mr_master_config(config_key);
