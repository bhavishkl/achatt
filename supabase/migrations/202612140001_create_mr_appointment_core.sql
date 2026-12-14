-- MR appointments: isolated scheduling and check-in schema.
-- All tables use RLS with no client policies; server-side service-role routes
-- must perform explicit authentication and company/representative authorization.

create table public.mr_representatives (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 2 and 120),
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  email text,
  organization text,
  is_active boolean not null default true,
  approval_status text not null default 'pending' check (approval_status in ('pending','approved','blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, phone_e164),
  unique (id, company_id)
);

create table public.mr_appointment_settings (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null unique references public.companies(id) on delete cascade,
  enabled boolean not null default false,
  timezone text not null default 'Asia/Kolkata',
  slot_duration_minutes integer not null default 15 check (slot_duration_minutes between 5 and 240),
  capacity_per_slot integer not null default 1 check (capacity_per_slot between 1 and 500),
  appointment_start_time time not null default '09:00',
  appointment_end_time time not null default '17:00',
  checkin_early_minutes integer not null default 30 check (checkin_early_minutes between 0 and 1440),
  checkin_late_minutes integer not null default 15 check (checkin_late_minutes between 0 and 1440),
  hospital_latitude numeric(10,7),
  hospital_longitude numeric(10,7),
  geofence_radius_meters integer not null default 150 check (geofence_radius_meters between 20 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (appointment_end_time > appointment_start_time),
  check ((hospital_latitude is null and hospital_longitude is null) or
    (hospital_latitude between -90 and 90 and hospital_longitude between -180 and 180))
);

create table public.mr_weekly_availability (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  is_available boolean not null default true,
  start_time time not null,
  end_time time not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, weekday),
  check (end_time > start_time)
);

create table public.mr_date_overrides (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  override_date date not null,
  is_available boolean not null default false,
  start_time time,
  end_time time,
  note text,
  created_at timestamptz not null default now(),
  unique (company_id, override_date),
  check (
    (is_available = false and start_time is null and end_time is null)
    or (is_available = true and start_time is not null and end_time is not null and end_time > start_time)
  )
);

create table public.mr_appointments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  representative_id uuid not null,
  appointment_date date not null,
  slot_start time not null,
  slot_end time not null,
  status text not null default 'booked' check (status in ('booked','cancelled','completed','no_show')),
  booked_at timestamptz not null default now(),
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (representative_id, company_id)
    references public.mr_representatives(id, company_id) on delete restrict,
  check (slot_end > slot_start)
);

create table public.mr_appointment_checkins (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.mr_appointments(id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  latitude numeric(10,7) not null check (latitude between -90 and 90),
  longitude numeric(10,7) not null check (longitude between -180 and 180),
  accuracy_meters numeric(8,2) not null check (accuracy_meters between 0 and 10000),
  distance_from_hospital_meters numeric(10,2),
  within_geofence boolean not null,
  validation_note text,
  created_at timestamptz not null default now()
);

create index mr_representatives_company_status_idx
  on public.mr_representatives(company_id, approval_status, is_active);
create index mr_appointments_company_date_status_idx
  on public.mr_appointments(company_id, appointment_date, status);
create index mr_appointments_representative_date_idx
  on public.mr_appointments(representative_id, appointment_date, status);
create index mr_weekly_availability_company_idx
  on public.mr_weekly_availability(company_id, weekday);
create index mr_date_overrides_company_date_idx
  on public.mr_date_overrides(company_id, override_date);

alter table public.mr_representatives enable row level security;
alter table public.mr_appointment_settings enable row level security;
alter table public.mr_weekly_availability enable row level security;
alter table public.mr_date_overrides enable row level security;
alter table public.mr_appointments enable row level security;
alter table public.mr_appointment_checkins enable row level security;

revoke all on public.mr_representatives, public.mr_appointment_settings,
  public.mr_weekly_availability, public.mr_date_overrides,
  public.mr_appointments, public.mr_appointment_checkins from anon, authenticated;
grant all on public.mr_representatives, public.mr_appointment_settings,
  public.mr_weekly_availability, public.mr_date_overrides,
  public.mr_appointments, public.mr_appointment_checkins to service_role;
