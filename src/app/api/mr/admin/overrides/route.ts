import { NextResponse } from "next/server";
import { getAppSession } from "@/lib/appSession";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export async function GET() {
  const session = await getAppSession();
  if (!session?.companyId) return NextResponse.json({ message: "Hospital sign-in required" }, { status: 401 });
  const { data, error } = await supabaseAdmin.from("mr_date_overrides").select("*")
    .eq("company_id", session.companyId).gte("override_date", new Date().toISOString().slice(0, 10))
    .order("override_date").limit(180);
  if (error) return NextResponse.json({ message: "Unable to load date overrides." }, { status: 500 });
  return NextResponse.json({ overrides: data || [] }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const session = await getAppSession();
  if (!session?.companyId) return NextResponse.json({ message: "Hospital sign-in required" }, { status: 401 });
  try {
    const body = await request.json();
    const date = String(body.date || "");
    const isAvailable = body.isAvailable === true;
    const startTime = body.startTime ? String(body.startTime) : null;
    const endTime = body.endTime ? String(body.endTime) : null;
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 250) : null;
    if (!datePattern.test(date) || date < new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) ||
        (isAvailable && (!startTime || !endTime || !timePattern.test(startTime) || !timePattern.test(endTime) || startTime >= endTime)) ||
        (!isAvailable && (startTime || endTime))) {
      return NextResponse.json({ message: "Invalid date override. Check the date and opening hours." }, { status: 400 });
    }
    const { data, error } = await supabaseAdmin.from("mr_date_overrides").upsert({
      company_id: session.companyId, override_date: date, is_available: isAvailable,
      start_time: isAvailable ? startTime : null, end_time: isAvailable ? endTime : null, note,
    }, { onConflict: "company_id,override_date" }).select("*").single();
    if (error) throw error;
    return NextResponse.json({ override: data });
  } catch (error) {
    console.error("MR date override save failed:", error);
    return NextResponse.json({ message: "Unable to save date override." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const session = await getAppSession();
  if (!session?.companyId) return NextResponse.json({ message: "Hospital sign-in required" }, { status: 401 });
  const date = new URL(request.url).searchParams.get("date") || "";
  if (!datePattern.test(date)) return NextResponse.json({ message: "A valid date is required." }, { status: 400 });
  const { error } = await supabaseAdmin.from("mr_date_overrides").delete()
    .eq("company_id", session.companyId).eq("override_date", date);
  if (error) return NextResponse.json({ message: "Unable to remove date override." }, { status: 500 });
  return NextResponse.json({ success: true });
}
