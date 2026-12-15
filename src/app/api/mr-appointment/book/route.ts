import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PHONE_RE = /^(?:\+91[- ]?)?[6-9]\d{9}$/;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const companyId = String(body.companyId ?? "").trim();
    const mrName = String(body.mrName ?? "").trim();
    const phone = String(body.phone ?? "").replace(/[\s-]/g, "");
    const place = String(body.place ?? "").trim();
    const appointmentDate = String(body.appointmentDate ?? "").trim();
    const latitude = body.latitude == null ? null : Number(body.latitude);
    const longitude = body.longitude == null ? null : Number(body.longitude);

    if (!companyId || mrName.length < 2 || mrName.length > 120 ||
        !PHONE_RE.test(phone) || place.length < 2 || place.length > 120 ||
        !DATE_RE.test(appointmentDate)) {
      return NextResponse.json(
        { message: "Enter a valid name, 10-digit Indian mobile number, city/place and appointment date." },
        { status: 400 }
      );
    }

    if ((latitude === null) !== (longitude === null) ||
        (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) ||
        (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
      return NextResponse.json({ message: "Location coordinates are invalid." }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin.rpc("create_mr_appointment", {
      p_company_id: companyId,
      p_mr_name: mrName,
      p_phone: phone,
      p_place: place,
      p_appointment_date: appointmentDate,
      p_latitude: latitude,
      p_longitude: longitude,
    });

    if (error) {
      return NextResponse.json({ message: "Unable to create appointment.", detail: error.message }, { status: 500 });
    }

    if (data?.error) {
      const status = data.code === "SLOTS_FULL" ? 409 :
        data.code === "DATE_UNAVAILABLE" ? 409 :
        data.code === "HOSPITAL_NOT_FOUND" ? 404 : 400;
      return NextResponse.json({ message: data.error, code: data.code }, { status });
    }

    return NextResponse.json({
      success: true,
      appointment: data.appointment,
      bookedCount: data.booked_count,
      dailySlotLimit: data.daily_slot_limit,
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Unexpected server error." },
      { status: 500 }
    );
  }
}
