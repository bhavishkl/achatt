import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00+05:30`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function minutes(value: string) {
  const [hours, mins] = value.slice(0, 5).split(":").map(Number);
  return hours * 60 + mins;
}

function timeString(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}:00`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const companyId = searchParams.get("companyId");
  const date = searchParams.get("date");
  if (!companyId || !date || !validDate(date)) {
    return NextResponse.json({ message: "A valid hospital and date are required." }, { status: 400 });
  }

  try {
    const [{ data: settings, error: settingsError }, { data: override, error: overrideError }] = await Promise.all([
      supabaseAdmin.from("mr_appointment_settings").select("enabled,slot_duration_minutes,capacity_per_slot,appointment_start_time,appointment_end_time").eq("company_id", companyId).maybeSingle(),
      supabaseAdmin.from("mr_date_overrides").select("is_available,start_time,end_time,note").eq("company_id", companyId).eq("override_date", date).maybeSingle(),
    ]);
    if (settingsError || overrideError) throw settingsError || overrideError;
    if (!settings?.enabled) return NextResponse.json({ date, available: false, reason: "Bookings are not enabled.", slots: [] });

    const dateObject = new Date(`${date}T12:00:00+05:30`);
    const weekday = dateObject.getUTCDay();
    let start = settings.appointment_start_time;
    let end = settings.appointment_end_time;
    let available = true;
    let note: string | null = null;

    if (override) {
      available = override.is_available;
      start = override.start_time || start;
      end = override.end_time || end;
      note = override.note;
    } else {
      const { data: weekly, error } = await supabaseAdmin.from("mr_weekly_availability")
        .select("is_available,start_time,end_time").eq("company_id", companyId).eq("weekday", weekday).maybeSingle();
      if (error) throw error;
      available = weekly?.is_available === true;
      start = weekly?.start_time || start;
      end = weekly?.end_time || end;
    }

    if (!available) return NextResponse.json({ date, available: false, reason: note || "Hospital is closed for appointments on this date.", slots: [] });

    const duration = settings.slot_duration_minutes;
    const startMinutes = minutes(start);
    const endMinutes = minutes(end);
    const slots = [];
    for (let cursor = startMinutes; cursor + duration <= endMinutes; cursor += duration) {
      slots.push({ start: timeString(cursor), end: timeString(cursor + duration), capacity: settings.capacity_per_slot });
    }

    const { data: bookings, error: bookingsError } = await supabaseAdmin.from("mr_appointments")
      .select("slot_start").eq("company_id", companyId).eq("appointment_date", date).eq("status", "booked");
    if (bookingsError) throw bookingsError;

    const counts = new Map<string, number>();
    for (const booking of bookings || []) {
      const key = String(booking.slot_start).slice(0, 8);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const availableSlots = slots.map((slot) => {
      const booked = counts.get(slot.start) || 0;
      return { ...slot, booked, remaining: Math.max(0, slot.capacity - booked), available: booked < slot.capacity };
    });

    return NextResponse.json({ date, available: true, note, slots: availableSlots }, {
      headers: { "Cache-Control": "public, max-age=15, stale-while-revalidate=30" },
    });
  } catch (error) {
    console.error("MR availability lookup failed:", error);
    return NextResponse.json({ message: "Unable to load appointment availability." }, { status: 500 });
  }
}
