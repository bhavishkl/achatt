import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { NextResponse } from "next/server";
import type { MrProfile, MrAppointment } from "@/types/mr";

type ProfileRow = {
  id: string;
  phone: string;
  name: string;
  email: string | null;
  qualification: string | null;
  registration_number: string | null;
  clinic_hospital: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  created_at: string;
  updated_at: string;
};

type AppointmentRow = {
  id: string;
  mr_profile_id: string;
  appointment_date: string;
  checked_in_at: string;
  purpose: string | null;
  notes: string | null;
  created_at: string;
};

function mapProfile(row: ProfileRow): MrProfile {
  return {
    id: row.id,
    phone: row.phone,
    name: row.name,
    email: row.email,
    qualification: row.qualification,
    registration_number: row.registration_number,
    clinic_hospital: row.clinic_hospital,
    address: row.address,
    city: row.city,
    state: row.state,
    pincode: row.pincode,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapAppointment(row: AppointmentRow): MrAppointment {
  return {
    id: row.id,
    mr_profile_id: row.mr_profile_id,
    appointment_date: row.appointment_date,
    checked_in_at: row.checked_in_at,
    purpose: row.purpose,
    notes: row.notes,
    created_at: row.created_at,
  };
}

const PHONE_PATTERN = /^[6-9]\d{9}$/;

function normalizePhone(value: string): string {
  return value.replace(/\D/g, "");
}

function getPhoneError(phone: string): string {
  const digits = normalizePhone(phone);
  if (!digits) return "Mobile number is required.";
  if (!PHONE_PATTERN.test(digits)) {
    return "Enter a valid 10-digit mobile number.";
  }
  return "";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const phone = normalizePhone(searchParams.get("phone") ?? "");

  const phoneError = getPhoneError(phone);
  if (phoneError) {
    return NextResponse.json({ message: phoneError }, { status: 400 });
  }

  try {
    const { data: profileRows, error: profileError } = await supabaseAdmin
      .from("mr_profiles")
      .select("*")
      .eq("phone", phone)
      .limit(1);

    if (profileError) {
      return NextResponse.json(
        { message: "Error looking up MR profile", error: profileError.message },
        { status: 500 },
      );
    }

    const profile = (profileRows ?? []).length > 0 ? mapProfile(profileRows[0] as ProfileRow) : null;

    let appointments: MrAppointment[] = [];
    if (profile) {
      const { data: appointmentRows, error: appointmentError } = await supabaseAdmin
        .from("mr_appointments")
        .select("*")
        .eq("mr_profile_id", profile.id)
        .order("checked_in_at", { ascending: false });

      if (appointmentError) {
        return NextResponse.json(
          { message: "Error fetching MR appointments", error: appointmentError.message },
          { status: 500 },
        );
      }
      appointments = (appointmentRows ?? []).map((row) => mapAppointment(row as AppointmentRow));
    }

    return NextResponse.json({ profile, appointments });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ message: "Internal Server Error", error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      phone?: string;
      name?: string;
      email?: string;
      qualification?: string;
      registration_number?: string;
      clinic_hospital?: string;
      address?: string;
      city?: string;
      state?: string;
      pincode?: string;
      purpose?: string;
    };

    const phone = normalizePhone(body.phone ?? "");
    const phoneError = getPhoneError(phone);
    if (phoneError) {
      return NextResponse.json({ message: phoneError }, { status: 400 });
    }

    const name = String(body.name ?? "").trim();
    if (!name) {
      return NextResponse.json({ message: "Name is required." }, { status: 400 });
    }

    const today = new Date().toISOString().split("T")[0];

    // Save/update profile details (entered once). Phone is the unique key.
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("mr_profiles")
      .upsert(
        {
          phone,
          name,
          email: body.email ?? null,
          qualification: body.qualification ?? null,
          registration_number: body.registration_number ?? null,
          clinic_hospital: body.clinic_hospital ?? null,
          address: body.address ?? null,
          city: body.city ?? null,
          state: body.state ?? null,
          pincode: body.pincode ?? null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "phone" },
      )
      .select("*")
      .single();

    if (profileError) {
      return NextResponse.json(
        { message: "Error saving MR profile", error: profileError.message },
        { status: 500 },
      );
    }

    const mappedProfile = mapProfile(profile as ProfileRow);

    // Record the check-in / appointment in the database
    const { data: appointment, error: appointmentError } = await supabaseAdmin
      .from("mr_appointments")
      .insert([
        {
          mr_profile_id: mappedProfile.id,
          appointment_date: today,
          purpose: body.purpose ?? null,
          notes: null,
        },
      ])
      .select("*")
      .single();

    if (appointmentError) {
      return NextResponse.json(
        { message: "Error saving MR appointment", error: appointmentError.message },
        { status: 500 },
      );
    }

    return NextResponse.json(
      { profile: mappedProfile, appointment: mapAppointment(appointment as AppointmentRow) },
      { status: 201 },
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ message: "Internal Server Error", error: message }, { status: 500 });
  }
}
