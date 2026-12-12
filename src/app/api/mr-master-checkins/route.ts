import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { NextResponse } from "next/server";

type CheckInRow = {
  id: string;
  device_id: string;
  name: string;
  company: string;
  phone: string;
  date: string;
  day: string;
  checked_in_at: string;
  created_at: string;
  latitude: number | null;
  longitude: number | null;
  accuracy_meters: number | null;
  distance_from_allowed_meters: number | null;
};

function mapCheckIn(row: CheckInRow) {
  return {
    id: row.id,
    deviceId: row.device_id,
    name: row.name,
    company: row.company,
    phone: row.phone,
    date: row.date,
    day: row.day,
    checkedInAt: row.checked_in_at,
    createdAt: row.created_at,
    latitude: row.latitude,
    longitude: row.longitude,
    accuracyMeters: row.accuracy_meters,
    distanceFromAllowedMeters: row.distance_from_allowed_meters,
  };
}

const normalize = (value: string) => value.trim().toLowerCase();
const todayDate = () => new Date().toISOString().split("T")[0];
const todayDayIndex = () => new Date().getDay(); // 0 = Sun … 6 = Sat

// Get current time in Indian Standard Time (UTC+5:30) as "HH:mm" for comparison
const getISTTime24 = () => {
  const now = new Date();
  const istOffsetMs = 5 * 60 * 60 * 1000 + 30 * 60 * 1000; // UTC+5:30
  const ist = new Date(now.getTime() + istOffsetMs);
  const h = String(ist.getUTCHours()).padStart(2, "0");
  const m = String(ist.getUTCMinutes()).padStart(2, "0");
  return `${h}:${m}`;
};

// Get current date in IST as YYYY-MM-DD
const getISTDate = () => {
  const now = new Date();
  const istOffsetMs = 5 * 60 * 60 * 1000 + 30 * 60 * 1000;
  const ist = new Date(now.getTime() + istOffsetMs);
  return ist.toISOString().split("T")[0];
};

const isWithinLast30Days = (dateStr: string) => {
  const d = new Date(`${dateStr}T00:00:00`);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diffMs = now.getTime() - d.getTime();
  return diffMs >= 0 && diffMs <= 30 * 24 * 60 * 60 * 1000;
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const deviceId = searchParams.get("deviceId");

  try {
    let query = supabaseAdmin
      .from("mr_master_checkins")
      .select("*")
      .order("checked_in_at", { ascending: false });

    if (deviceId) {
      query = query.eq("device_id", deviceId);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json(
        { message: "Error fetching check-ins", error: error.message },
        { status: 500 },
      );
    }

    return NextResponse.json({
      checkins: (data ?? []).map((row) => mapCheckIn(row as CheckInRow)),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ message: "Internal Server Error", error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      deviceId?: string;
      name?: string;
      company?: string;
      phone?: string;
      date?: string;
      day?: string;
      checkinStartTime?: string;
      latitude?: number | null;
      longitude?: number | null;
      accuracyMeters?: number | null;
      allowedLatitude?: number | null;
      allowedLongitude?: number | null;
      geolocationRadiusMeters?: number;
    };

    const deviceId = String(body.deviceId ?? "").trim();
    const name = String(body.name ?? "").trim();
    const company = String(body.company ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const date = body.date ?? getISTDate();
    const day = body.day ?? new Date().toLocaleDateString("en-IN", { weekday: "long", timeZone: "Asia/Kolkata" });
    const checkinStartTime = body.checkinStartTime ?? "09:00";
    const latitude = body.latitude ?? null;
    const longitude = body.longitude ?? null;
    const accuracyMeters = body.accuracyMeters ?? null;
    const allowedLatitude = body.allowedLatitude ?? null;
    const allowedLongitude = body.allowedLongitude ?? null;
    const geolocationRadiusMeters = body.geolocationRadiusMeters ?? 100;

    if (!deviceId) {
      return NextResponse.json({ message: "Device ID is required" }, { status: 400 });
    }
    if (!name) {
      return NextResponse.json({ message: "MR name is required" }, { status: 400 });
    }
    if (!company) {
      return NextResponse.json({ message: "Company is required" }, { status: 400 });
    }
    if (!phone) {
      return NextResponse.json({ message: "Phone number is required" }, { status: 400 });
    }

    // Load config-like limits (kept in sync with client defaults)
    const dailyLimit = 5;
    const weeklyAvailability = [true, true, true, true, true, true, true];
    const perDeviceDuplicateRestriction = true;

    const dayIndex = todayDayIndex();

    // 1. Weekly availability for today
    if (!weeklyAvailability[dayIndex]) {
      return NextResponse.json(
        {
          message: `Check-ins are not available on ${day}. Weekly availability is disabled for this day.`,
          code: "WEEKDAY_DISABLED",
        },
        { status: 400 },
      );
    }

    // 1.5. Check-in start time — check-ins allowed only at or after this time (IST)
    const nowHHmm = getISTTime24();
    if (checkinStartTime && nowHHmm < checkinStartTime) {
      return NextResponse.json(
        {
          message: `Check-ins for today open at ${checkinStartTime}. Current IST time is ${nowHHmm}.`,
          code: "CHECKIN_NOT_OPEN",
        },
        { status: 400 },
      );
    }

    // 1.7. Geolocation check — if allowed location is set, user must be within radius
    if (allowedLatitude != null && allowedLongitude != null && latitude != null && longitude != null) {
      const distance = haversineDistance(
        allowedLatitude,
        allowedLongitude,
        latitude,
        longitude,
      );
      if (distance > geolocationRadiusMeters) {
        return NextResponse.json(
          {
            message: `You are ${Math.round(distance)} meters away from the allowed location. Maximum allowed: ${geolocationRadiusMeters} meters.`,
            code: "GEOLOCATION_OUT_OF_RANGE",
            distance,
          },
          { status: 400 },
        );
      }
    }

    // Fetch existing check-ins for validation
    const { data: allRows, error: fetchError } = await supabaseAdmin
      .from("mr_master_checkins")
      .select("*");

    if (fetchError) {
      return NextResponse.json(
        { message: "Error fetching existing check-ins", error: fetchError.message },
        { status: 500 },
      );
    }

    const rows = (allRows ?? []) as CheckInRow[];

    const todaysCheckins = rows.filter((c) => c.date === date);
    const todaysCount = todaysCheckins.length;

    // 2. Daily limit
    if (dailyLimit > 0 && todaysCount >= dailyLimit) {
      return NextResponse.json(
        {
          message: `Daily check-in limit of ${dailyLimit} for ${date} has been reached.`,
          code: "DAILY_LIMIT_REACHED",
        },
        { status: 400 },
      );
    }

    // 3. One entry only per day from 1 device, even if phone number differs
    const deviceDuplicateToday = rows.some(
      (c) => c.device_id === deviceId && c.date === date,
    );
    if (deviceDuplicateToday) {
      return NextResponse.json(
        {
          message: "This device has already checked in today. Only one check-in per device per day is allowed.",
          code: "DEVICE_DAILY_DUPLICATE",
        },
        { status: 400 },
      );
    }

    // 4. Per-device duplicate restriction (same phone, same device, once per day)
    if (
      perDeviceDuplicateRestriction &&
      todaysCheckins.some((c) => c.device_id === deviceId && normalize(c.phone) === normalize(phone))
    ) {
      return NextResponse.json(
        {
          message: "This device has already checked in with this phone number today.",
          code: "DEVICE_PHONE_DUPLICATE",
        },
        { status: 400 },
      );
    }

    // 5. Duplicate lookup: same phone + same name + same company in last 30 days
    const samePhoneRecent = rows.filter(
      (c) =>
        normalize(c.phone) === normalize(phone) && isWithinLast30Days(c.date),
    );

    if (
      samePhoneRecent.some(
        (c) =>
          normalize(c.name) === normalize(name) &&
          normalize(c.company) === normalize(company),
      )
    ) {
      return NextResponse.json(
        {
          message: "A check-in with the same phone number, name and company already exists in the last 30 days.",
          code: "PHONE_NAME_COMPANY_DUPLICATE",
        },
        { status: 400 },
      );
    }

    // 6. Only 2 check-ins in last 30 days allowed per phone number
    if (samePhoneRecent.length >= 2) {
      return NextResponse.json(
        {
          message: `Maximum of 2 check-ins allowed in the last 30 days for this phone number (currently ${samePhoneRecent.length}).`,
          code: "PHONE_30DAY_LIMIT",
        },
        { status: 400 },
      );
    }

    // Compute distance from allowed location for storage
    let distanceFromAllowed = null;
    if (allowedLatitude != null && allowedLongitude != null && latitude != null && longitude != null) {
      distanceFromAllowed = haversineDistance(
        allowedLatitude,
        allowedLongitude,
        latitude,
        longitude,
      );
    }

    const { data: inserted, error: insertError } = await supabaseAdmin
      .from("mr_master_checkins")
      .insert([
        {
          device_id: deviceId,
          name,
          company,
          phone,
          date,
          day,
          checked_in_at: new Date().toISOString(),
          latitude,
          longitude,
          accuracy_meters: accuracyMeters,
          distance_from_allowed_meters: distanceFromAllowed,
        },
      ])
      .select("*")
      .single();

    if (insertError) {
      return NextResponse.json(
        { message: "Error saving check-in", error: insertError.message },
        { status: 500 },
      );
    }

    return NextResponse.json({ checkin: mapCheckIn(inserted as CheckInRow) }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ message: "Internal Server Error", error: message }, { status: 500 });
  }
}

// Haversine distance in meters between two lat/lon points
function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000; // Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
