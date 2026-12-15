import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const appointmentId = String(body.appointmentId ?? "");
    const deviceId = String(body.deviceId ?? "");
    if (!UUID_RE.test(appointmentId) || !UUID_RE.test(deviceId)) return NextResponse.json({ message: "Invalid appointment or device ID." }, { status: 400 });
    const { data, error } = await supabaseAdmin.from("mr_appointments")
      .update({ status: "cancelled", updated_at: new Date().toISOString() })
      .eq("id", appointmentId).eq("device_id", deviceId)
      .in("status", ["pending", "confirmed"]).select("id").maybeSingle();
    if (error) return NextResponse.json({ message: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ message: "Appointment not found or already exited." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ message: error instanceof Error ? error.message : "Unable to exit appointment." }, { status: 500 });
  }
}
