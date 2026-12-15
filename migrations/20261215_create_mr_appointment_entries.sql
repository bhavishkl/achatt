create table if not exists public.mr_appointments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  mr_name text not null check (char_length(trim(mr_name)) between 2 and 120),
  phone text not null check (char_length(trim(phone)) between 10 and 16),
  place text not null check (char_length(trim(place)) between 2 and 120),
  appointment_date date not null,
  checkin_start_time time not null,
  mr_visit_time time not null,
  latitude numeric(10,7),
  longitude numeric(10,7),
  status text not null default 'pending'
    check (status in ('pending','confirmed','cancelled','completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mr_appointments_coordinates_check check (
    (latitude is null and longitude is null) or
    (latitude between -90 and 90 and longitude between -180 and 180)
  )
);

create index if not exists mr_appointments_company_date_status_idx
  on public.mr_appointments (company_id, appointment_date, status);

alter table public.mr_appointments enable row level security;
revoke all on public.mr_appointments from anon, authenticated;
grant all on public.mr_appointments to service_role;

create or replace function public.create_mr_appointment(
  p_company_id uuid,
  p_mr_name text,
  p_phone text,
  p_place text,
  p_appointment_date date,
  p_latitude numeric default null,
  p_longitude numeric default null
)
returns jsonb
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_master public.mr_master%rowtype;
  v_booked integer;
  v_appointment public.mr_appointments%rowtype;
begin
  perform pg_advisory_xact_lock(
    hashtextextended(p_company_id::text || ':' || p_appointment_date::text, 0)
  );

  select * into v_master from public.mr_master where company_id = p_company_id;
  if not found then
    return jsonb_build_object('error', 'Hospital appointment settings were not found.', 'code', 'HOSPITAL_NOT_FOUND');
  end if;

  if not (p_appointment_date = any(v_master.available_dates)) then
    return jsonb_build_object('error', 'This date is no longer available. Please select another date.', 'code', 'DATE_UNAVAILABLE');
  end if;

  select count(*)::integer into v_booked
  from public.mr_appointments
  where company_id = p_company_id
    and appointment_date = p_appointment_date
    and status in ('pending', 'confirmed');

  if v_booked >= v_master.daily_slot_limit then
    return jsonb_build_object('error', 'All appointments for this date are full.', 'code', 'SLOTS_FULL');
  end if;

  insert into public.mr_appointments (
    company_id, mr_name, phone, place, appointment_date,
    checkin_start_time, mr_visit_time, latitude, longitude
  ) values (
    p_company_id, trim(p_mr_name), trim(p_phone), trim(p_place), p_appointment_date,
    v_master.checkin_start_time, v_master.mr_visit_time, p_latitude, p_longitude
  )
  returning * into v_appointment;

  return jsonb_build_object(
    'appointment', to_jsonb(v_appointment),
    'booked_count', v_booked + 1,
    'daily_slot_limit', v_master.daily_slot_limit
  );
end;
$$;

revoke all on function public.create_mr_appointment(uuid, text, text, text, date, numeric, numeric) from public, anon, authenticated;
grant execute on function public.create_mr_appointment(uuid, text, text, text, date, numeric, numeric) to service_role;
