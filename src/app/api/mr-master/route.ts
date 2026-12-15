import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

async function verifyCompanyAccess(companyId: string, userId: string) {
  const { data, error } = await supabaseAdmin
    .from("users").select("company_id").eq("id", userId).single();
  if (error || data?.company_id !== companyId) return false;
  return true;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const companyId = searchParams.get("companyId");
  const userId = searchParams.get("userId");
  if (!companyId || !userId) return NextResponse.json({ message: "companyId and userId are required." }, { status: 400 });
  if (!(await verifyCompanyAccess(companyId, userId))) return NextResponse.json({ message: "You are not authorized to access these settings." }, { status: 403 });

  const [{ data: company, error: companyError }, { data: settings, error }] = await Promise.all([
    supabaseAdmin.from("companies").select("name").eq("id", companyId).single(),
    supabaseAdmin.from("mr_master").select("*").eq("company_id", companyId).maybeSingle(),
  ]);
  if (companyError) return NextResponse.json({ message: companyError.message }, { status: 500 });
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });

  return NextResponse.json({
    companyId,
    companyName: company.name,
    availableDates: (settings?.available_dates ?? []).map((date: string) => date.slice(0, 10)),
    checkinStartTime: settings?.checkin_start_time?.slice(0, 5) ?? "09:00",
    mrVisitTime: settings?.mr_visit_time?.slice(0, 5) ?? "10:00",
    dailySlotLimit: settings?.daily_slot_limit ?? 20,
    latitude: settings?.latitude?.toString() ?? "",
    longitude: settings?.longitude?.toString() ?? "",
  });
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { companyId, userId } = body;
    if (!companyId || !userId) return NextResponse.json({ message: "Company and user are required." }, { status: 400 });
    if (!(await verifyCompanyAccess(companyId, userId))) return NextResponse.json({ message: "You are not authorized to update these settings." }, { status: 403 });

    const { data: company, error: companyError } = await supabaseAdmin.from("companies").select("name").eq("id", companyId).single();
    if (companyError) return NextResponse.json({ message: companyError.message }, { status: 500 });

    const availableDates = Array.isArray(body.availableDates)
      ? [...new Set(body.availableDates.filter((date: unknown) => typeof date === "string" && /^\\d{4}-\\d{2}-\\d{2}$/.test(date)))].sort()
      : [];
    const dailySlotLimit = Number(body.dailySlotLimit);
    if (!Number.isInteger(dailySlotLimit) || dailySlotLimit < 1 || dailySlotLimit > 500) return NextResponse.json({ message: "Daily slot limit must be between 1 and 500." }, { status: 400 });
    if (!/^([01]\\d|2[0-3]):[0-5]\\d$/.test(body.checkinStartTime) || !/^([01]\\d|2[0-3]):[0-5]\\d$/.test(body.mrVisitTime)) return NextResponse.json({ message: "Enter valid appointment times." }, { status: 400 });

    const latitude = body.latitude === "" || body.latitude == null ? null : Number(body.latitude);
    const longitude = body.longitude === "" || body.longitude == null ? null : Number(body.longitude);
    if ((latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) ||
        (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
      return NextResponse.json({ message: "Enter valid hospital coordinates." }, { status: 400 });
    }

    const { error } = await supabaseAdmin.from("mr_master").upsert({
      company_id: companyId,
      company_name: company.name,
      available_dates: availableDates,
      checkin_start_time: body.checkinStartTime,
      mr_visit_time: body.mrVisitTime,
      daily_slot_limit: dailySlotLimit,
      latitude,
      longitude,
      updated_at: new Date().toISOString(),
    }, { onConflict: "company_id" });
    if (error) return NextResponse.json({ message: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ message: error instanceof Error ? error.message : "Unexpected server error." }, { status: 500 });
  }
}
