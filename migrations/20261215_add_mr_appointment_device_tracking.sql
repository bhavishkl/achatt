alter table public.mr_appointments
  add column if not exists device_id uuid;

create index if not exists mr_appointments_device_id_created_at_idx
  on public.mr_appointments (device_id, created_at desc);

drop function if exists public.create_mr_appointment(uuid, text, text, date, numeric, numeric, numeric);

create or replace function public.create_mr_appointment(
  p_company_id uuid,
  p_mr_name text,
  p_phone text,
  p_appointment_date date,
  p_latitude numeric,
  p_longitude numeric,
  p_location_accuracy_m numeric,
  p_device_id uuid
)
returns jsonb
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_master public.mr_master%rowtype;
  v_booked integer;
  v_appointment public.mr_appointments%rowtype;
  v_distance_m double precision;
begin
  if p_device_id is null then
    return jsonb_build_object('error', 'Device ID is required.', 'code', 'DEVICE_ID_REQUIRED');
  end if;
  if p_latitude is null or p_longitude is null or p_location_accuracy_m is null then
    return jsonb_build_object('error', 'GPS location is required.', 'code', 'GPS_REQUIRED');
  end if;
  if p_location_accuracy_m <= 0 or p_location_accuracy_m > 100 then
    return jsonb_build_object('error', 'GPS accuracy must be 100 metres or better. Please retry GPS.', 'code', 'GPS_ACCURACY_LOW');
  end if;
  if p_latitude < -90 or p_latitude > 90 or p_longitude < -180 or p_longitude > 180 then
    return jsonb_build_object('error', 'Invalid GPS coordinates.', 'code', 'GPS_INVALID');
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_company_id::text || ':' || p_appointment_date::text, 0));

  select * into v_master from public.mr_master where company_id = p_company_id;
  if not found then
    return jsonb_build_object('error', 'Hospital appointment settings were not found.', 'code', 'HOSPITAL_NOT_FOUND');
  end if;
  if v_master.latitude is null or v_master.longitude is null then
    return jsonb_build_object('error', 'This hospital has not configured its GPS location. Booking is unavailable.', 'code', 'HOSPITAL_LOCATION_MISSING');
  end if;

  v_distance_m := 6371000 * 2 * asin(sqrt(
    power(sin(radians(p_latitude::double precision - v_master.latitude::double precision) / 2), 2) +
    cos(radians(v_master.latitude::double precision)) * cos(radians(p_latitude::double precision)) *
    power(sin(radians(p_longitude::double precision - v_master.longitude::double precision) / 2), 2)
  ));

  if v_distance_m > 100 then
    return jsonb_build_object('error', 'You must be within 100 metres of the hospital to book. Current GPS distance: ' || round(v_distance_m)::text || ' metres.', 'code', 'OUTSIDE_HOSPITAL_RADIUS', 'distance_m', round(v_distance_m));
  end if;
  if not (p_appointment_date = any(v_master.available_dates)) then
    return jsonb_build_object('error', 'This date is no longer available. Please select another date.', 'code', 'DATE_UNAVAILABLE');
  end if;

  select count(*)::integer into v_booked
  from public.mr_appointments
  where company_id = p_company_id and appointment_date = p_appointment_date
    and status in ('pending', 'confirmed');
  if v_booked >= v_master.daily_slot_limit then
    return jsonb_build_object('error', 'All appointments for this date are full.', 'code', 'SLOTS_FULL');
  end if;

  insert into public.mr_appointments (
    company_id, mr_name, phone, place, appointment_date,
    checkin_start_time, mr_visit_time, latitude, longitude, location_accuracy_m, device_id
  ) values (
    p_company_id, trim(p_mr_name), trim(p_phone), null, p_appointment_date,
    v_master.checkin_start_time, v_master.mr_visit_time, p_latitude, p_longitude, p_location_accuracy_m, p_device_id
  )
  returning * into v_appointment;

  return jsonb_build_object('appointment', to_jsonb(v_appointment), 'booked_count', v_booked + 1,
    'daily_slot_limit', v_master.daily_slot_limit, 'distance_m', round(v_distance_m));
end;
$$;

revoke all on function public.create_mr_appointment(uuid, text, text, date, numeric, numeric, numeric, uuid) from public, anon, authenticated;
grant execute on function public.create_mr_appointment(uuid, text, text, date, numeric, numeric, numeric, uuid) to service_role;
