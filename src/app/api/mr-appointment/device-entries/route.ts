import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const deviceId = new URL(request.url).searchParams.get("deviceId") ?? "";
  if (!UUID_RE.test(deviceId)) return NextResponse.json({ message: "Invalid device ID." }, { status: 400 });
  const { data, error } = await supabaseAdmin.from("mr_appointments")
    .select("id, company_id, mr_name, phone, appointment_date, checkin_start_time, mr_visit_time, status, created_at")
    .eq("device_id", deviceId).order("appointment_date", { ascending: true }).order("created_at", { ascending: false });
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  const rows = data ?? [];
  const companyIds = [...new Set(rows.map((row) => row.company_id))];
  const { data: hospitals, error: hospitalError } = companyIds.length
    ? await supabaseAdmin.from("mr_master").select("company_id, company_name").in("company_id", companyIds)
    : { data: [], error: null };
  if (hospitalError) return NextResponse.json({ message: hospitalError.message }, { status: 500 });
  const names = new Map((hospitals ?? []).map((hospital) => [hospital.company_id, hospital.company_name]));
  return NextResponse.json({ appointments: rows.map((row) => ({ ...row, company_name: names.get(row.company_id) ?? "Hospital" })) });
}
