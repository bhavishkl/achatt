import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from("mr_master")
      .select("company_id, company_name, available_dates, checkin_start_time, mr_visit_time, daily_slot_limit, latitude, longitude")
      .order("company_name", { ascending: true });

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }

    const hospitals = data ?? [];
    const companyIds = hospitals.map((hospital) => hospital.company_id);
    const dates = [...new Set(hospitals.flatMap((hospital) =>
      (hospital.available_dates ?? []).map((date: string) => date.slice(0, 10))
    ))];

    let bookingRows: { company_id: string; appointment_date: string }[] = [];
    if (companyIds.length && dates.length) {
      const { data: bookings, error: bookingError } = await supabaseAdmin
        .from("mr_appointments")
        .select("company_id, appointment_date")
        .in("company_id", companyIds)
        .in("appointment_date", dates)
        .in("status", ["pending", "confirmed"]);

      if (bookingError) {
        return NextResponse.json({ message: bookingError.message }, { status: 500 });
      }
      bookingRows = bookings ?? [];
    }

    const counts = new Map<string, number>();
    for (const booking of bookingRows) {
      const key = `${booking.company_id}:${String(booking.appointment_date).slice(0, 10)}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    return NextResponse.json({
      hospitals: hospitals.map((hospital) => ({
        ...hospital,
        available_dates: (hospital.available_dates ?? []).map((date: string) => {
          const normalizedDate = date.slice(0, 10);
          const bookedCount = counts.get(`${hospital.company_id}:${normalizedDate}`) ?? 0;
          return {
            date: normalizedDate,
            bookedCount,
            remainingSlots: Math.max(0, hospital.daily_slot_limit - bookedCount),
          };
        }),
        checkin_start_time: hospital.checkin_start_time?.slice(0, 5) ?? null,
        mr_visit_time: hospital.mr_visit_time?.slice(0, 5) ?? null,
      })),
    });
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Unable to load hospitals." },
      { status: 500 }
    );
  }
}
