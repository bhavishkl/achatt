import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

async function verifyCompanyAccess(companyId: string, userId: string) {
  const { data, error } = await supabaseAdmin.from("users").select("company_id").eq("id", userId).single();
  return !error && data?.company_id === companyId;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const companyId = searchParams.get("companyId");
  const userId = searchParams.get("userId");
  if (!companyId || !userId) return NextResponse.json({ message: "companyId and userId are required." }, { status: 400 });
  if (!(await verifyCompanyAccess(companyId, userId))) return NextResponse.json({ message: "You are not authorized to view these appointments." }, { status: 403 });
  const { data, error } = await supabaseAdmin.from("mr_appointments")
    .select("id, mr_name, phone, appointment_date, checkin_start_time, mr_visit_time, latitude, longitude, location_accuracy_m, status, created_at")
    .eq("company_id", companyId).order("appointment_date", { ascending: true }).order("created_at", { ascending: true });
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  const grouped: Record<string, typeof data> = {};
  for (const appointment of data ?? []) {
    const date = String(appointment.appointment_date).slice(0, 10);
    (grouped[date] ??= []).push(appointment);
  }
  return NextResponse.json({ appointments: data ?? [], byDate: grouped });
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const companyId = String(body.companyId ?? "");
    const userId = String(body.userId ?? "");
    const appointmentId = String(body.appointmentId ?? "");
    if (!companyId || !userId || !appointmentId) return NextResponse.json({ message: "Missing appointment details." }, { status: 400 });
    if (!(await verifyCompanyAccess(companyId, userId))) return NextResponse.json({ message: "You are not authorized to delete this entry." }, { status: 403 });
    const { data, error } = await supabaseAdmin.from("mr_appointments").delete()
      .eq("id", appointmentId).eq("company_id", companyId).select("id").maybeSingle();
    if (error) return NextResponse.json({ message: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ message: "Appointment entry not found." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ message: error instanceof Error ? error.message : "Unable to delete appointment." }, { status: 500 });
  }
}
