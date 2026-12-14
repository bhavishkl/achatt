import { NextResponse } from "next/server";
import { getAppSession } from "@/lib/appSession";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

async function getCompanySession() {
  const session = await getAppSession();
  if (!session?.companyId) return null;
  return session;
}

export async function GET() {
  const session = await getCompanySession();
  if (!session) return NextResponse.json({ message: "Hospital sign-in required" }, { status: 401 });

  const companyId = session.companyId!;
  const [settingsResult, weeklyResult, overridesResult, repsResult] = await Promise.all([
    supabaseAdmin.from("mr_appointment_settings").select("*").eq("company_id", companyId).maybeSingle(),
    supabaseAdmin.from("mr_weekly_availability").select("*").eq("company_id", companyId).order("weekday"),
    supabaseAdmin.from("mr_date_overrides").select("*").eq("company_id", companyId).gte("override_date", new Date().toISOString().slice(0, 10)).order("override_date").limit(90),
    supabaseAdmin.from("mr_representatives").select("id,full_name,phone_e164,email,organization,is_active,approval_status,created_at").eq("company_id", companyId).order("created_at", { ascending: false }),
  ]);

  const error = settingsResult.error || weeklyResult.error || overridesResult.error || repsResult.error;
  if (error) {
    console.error("MR admin load failed:", error);
    return NextResponse.json({ message: "Unable to load MR settings" }, { status: 500 });
  }

  return NextResponse.json({
    settings: settingsResult.data,
    weeklyAvailability: weeklyResult.data ?? [],
    dateOverrides: overridesResult.data ?? [],
    representatives: repsResult.data ?? [],
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PUT(request: Request) {
  const session = await getCompanySession();
  if (!session) return NextResponse.json({ message: "Hospital sign-in required" }, { status: 401 });

  try {
    const body = await request.json();
    const slotDuration = Number(body.slotDurationMinutes);
    const capacity = Number(body.capacityPerSlot);
    const startTime = String(body.appointmentStartTime ?? "");
    const endTime = String(body.appointmentEndTime ?? "");
    const radius = Number(body.geofenceRadiusMeters);
    const early = Number(body.checkinEarlyMinutes);
    const late = Number(body.checkinLateMinutes);
    const lat = body.hospitalLatitude === "" || body.hospitalLatitude == null ? null : Number(body.hospitalLatitude);
    const lng = body.hospitalLongitude === "" || body.hospitalLongitude == null ? null : Number(body.hospitalLongitude);
    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

    if (!Number.isInteger(slotDuration) || slotDuration < 5 || slotDuration > 240 ||
        !Number.isInteger(capacity) || capacity < 1 || capacity > 500 ||
        !timePattern.test(startTime) || !timePattern.test(endTime) || startTime >= endTime ||
        !Number.isInteger(radius) || radius < 20 || radius > 5000 ||
        !Number.isInteger(early) || early < 0 || early > 1440 ||
        !Number.isInteger(late) || late < 0 || late > 1440 ||
        (lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) ||
        (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180)) ||
        ((lat === null) !== (lng === null))) {
      return NextResponse.json({ message: "Check the timing, slot, capacity, geofence and coordinates values." }, { status: 400 });
    }

    const companyId = session.companyId!;
    const { error: settingsError } = await supabaseAdmin.from("mr_appointment_settings").upsert({
      company_id: companyId,
      enabled: body.enabled === true,
      timezone: "Asia/Kolkata",
      slot_duration_minutes: slotDuration,
      capacity_per_slot: capacity,
      appointment_start_time: startTime,
      appointment_end_time: endTime,
      checkin_early_minutes: early,
      checkin_late_minutes: late,
      hospital_latitude: lat,
      hospital_longitude: lng,
      geofence_radius_meters: radius,
      updated_at: new Date().toISOString(),
    }, { onConflict: "company_id" });
    if (settingsError) throw settingsError;

    if (!Array.isArray(body.weeklyAvailability) || body.weeklyAvailability.length !== 7) {
      return NextResponse.json({ message: "Provide all seven weekly availability days." }, { status: 400 });
    }
    const weeklyRows = body.weeklyAvailability.map((day: any, index: number) => {
      const dayStart = String(day.startTime || startTime);
      const dayEnd = String(day.endTime || endTime);
      if (Number(day.weekday) !== index || (day.isAvailable && (!timePattern.test(dayStart) || !timePattern.test(dayEnd) || dayStart >= dayEnd))) {
        throw new Error("Invalid weekly availability.");
      }
      return {
        company_id: companyId,
        weekday: index,
        is_available: day.isAvailable === true,
        start_time: dayStart,
        end_time: dayEnd,
        updated_at: new Date().toISOString(),
      };
    });

    const { error: deleteError } = await supabaseAdmin.from("mr_weekly_availability").delete().eq("company_id", companyId);
    if (deleteError) throw deleteError;
    const { error: weeklyError } = await supabaseAdmin.from("mr_weekly_availability").insert(weeklyRows);
    if (weeklyError) throw weeklyError;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("MR settings save failed:", error);
    return NextResponse.json({ message: error instanceof Error ? error.message : "Unable to save MR settings" }, { status: 500 });
  }
}
