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
    const appointmentDate = String(body.appointmentDate ?? "").trim();
    const latitude = body.latitude == null ? null : Number(body.latitude);
    const longitude = body.longitude == null ? null : Number(body.longitude);
    const accuracy = body.locationAccuracy == null ? null : Number(body.locationAccuracy);
    const deviceId = String(body.deviceId ?? "").trim();

    if (!companyId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(deviceId) || mrName.length < 2 || mrName.length > 120 ||
        !PHONE_RE.test(phone) || !DATE_RE.test(appointmentDate)) {
      return NextResponse.json(
        { message: "Enter a valid name and 10-digit Indian mobile number." },
        { status: 400 }
      );
    }

    if (latitude === null || longitude === null || accuracy === null ||
        !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        !Number.isFinite(accuracy) || latitude < -90 || latitude > 90 ||
        longitude < -180 || longitude > 180 || accuracy <= 0 || accuracy > 100) {
      return NextResponse.json(
        { message: "A GPS fix with accuracy of 100 metres or better is required. Please retry GPS." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin.rpc("create_mr_appointment", {
      p_company_id: companyId,
      p_mr_name: mrName,
      p_phone: phone,
      p_appointment_date: appointmentDate,
      p_latitude: latitude,
      p_longitude: longitude,
      p_location_accuracy_m: accuracy,
      p_device_id: deviceId,
    });

    if (error) {
      return NextResponse.json({ message: "Unable to create appointment.", detail: error.message }, { status: 500 });
    }

    if (data?.error) {
      const status = ["SLOTS_FULL", "DATE_UNAVAILABLE", "OUTSIDE_HOSPITAL_RADIUS", "GPS_ACCURACY_LOW"].includes(data.code) ? 409 :
        data.code === "HOSPITAL_NOT_FOUND" ? 404 : 400;
      return NextResponse.json({ message: data.error, code: data.code, distance_m: data.distance_m }, { status });
    }

    return NextResponse.json({
      success: true,
      appointment: data.appointment,
      bookedCount: data.booked_count,
      dailySlotLimit: data.daily_slot_limit,
      distance_m: data.distance_m,
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Unexpected server error." },
      { status: 500 }
    );
  }
}
