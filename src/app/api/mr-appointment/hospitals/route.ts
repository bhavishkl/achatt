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

    const hospitals = (data ?? []).map((hospital) => ({
      ...hospital,
      available_dates: (hospital.available_dates ?? []).map((date: string) => date.slice(0, 10)),
      checkin_start_time: hospital.checkin_start_time?.slice(0, 5) ?? null,
      mr_visit_time: hospital.mr_visit_time?.slice(0, 5) ?? null,
    }));

    return NextResponse.json({ hospitals });
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Unable to load hospitals." },
      { status: 500 }
    );
  }
}
