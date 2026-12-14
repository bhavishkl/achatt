import { NextResponse } from "next/server";
import { getAppSession } from "@/lib/appSession";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(request: Request) {
  const session = await getAppSession();
  if (!session?.companyId) return NextResponse.json({ message: "Hospital sign-in required" }, { status: 401 });

  try {
    const body = await request.json();
    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.replace(/\D/g, "") : "";
    const email = typeof body.email === "string" && body.email.trim() ? body.email.trim().toLowerCase() : null;
    const organization = typeof body.organization === "string" && body.organization.trim() ? body.organization.trim() : null;

    if (fullName.length < 2 || fullName.length > 120 || !/^[6-9]\d{9}$/.test(phone)) {
      return NextResponse.json({ message: "Enter a valid name and 10-digit Indian mobile number." }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin.from("mr_representatives").insert({
      company_id: session.companyId,
      full_name: fullName,
      phone_e164: `+91${phone}`,
      email,
      organization,
      approval_status: "pending",
      is_active: true,
    }).select("id,full_name,phone_e164,email,organization,is_active,approval_status,created_at").single();

    if (error?.code === "23505") return NextResponse.json({ message: "This mobile number is already registered." }, { status: 409 });
    if (error) throw error;
    return NextResponse.json({ representative: data }, { status: 201 });
  } catch (error) {
    console.error("MR representative creation failed:", error);
    return NextResponse.json({ message: "Unable to add representative." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const session = await getAppSession();
  if (!session?.companyId) return NextResponse.json({ message: "Hospital sign-in required" }, { status: 401 });

  try {
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id : "";
    const approvalStatus = body.approvalStatus;
    const isActive = body.isActive;
    if (!id || (approvalStatus !== undefined && !["pending", "approved", "blocked"].includes(approvalStatus)) ||
        (isActive !== undefined && typeof isActive !== "boolean")) {
      return NextResponse.json({ message: "Invalid representative update." }, { status: 400 });
    }

    const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (approvalStatus !== undefined) update.approval_status = approvalStatus;
    if (isActive !== undefined) update.is_active = isActive;

    const { data, error } = await supabaseAdmin.from("mr_representatives").update(update)
      .eq("id", id).eq("company_id", session.companyId)
      .select("id,full_name,phone_e164,email,organization,is_active,approval_status,created_at").maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ message: "Representative not found." }, { status: 404 });
    return NextResponse.json({ representative: data });
  } catch (error) {
    console.error("MR representative update failed:", error);
    return NextResponse.json({ message: "Unable to update representative." }, { status: 500 });
  }
}
