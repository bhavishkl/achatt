import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { NextResponse } from "next/server";

type ConfigRow = {
  id: string;
  config_key: string;
  daily_limit: number;
  weekly_availability: boolean[];
  per_device_duplicate: boolean;
  checkin_start_time: string;
  allowed_latitude: number | null;
  allowed_longitude: number | null;
  geolocation_radius_meters: number;
  created_at: string;
  updated_at: string;
};

function mapConfig(row: ConfigRow) {
  return {
    id: row.id,
    configKey: row.config_key,
    dailyLimit: row.daily_limit,
    weeklyAvailability: row.weekly_availability,
    perDeviceDuplicateRestriction: row.per_device_duplicate,
    checkinStartTime: row.checkin_start_time,
    allowedLatitude: row.allowed_latitude,
    allowedLongitude: row.allowed_longitude,
    geolocationRadiusMeters: row.geolocation_radius_meters,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const DEFAULT_CONFIG = {
  dailyLimit: 5,
  weeklyAvailability: [true, true, true, true, true, true, true],
  perDeviceDuplicateRestriction: true,
  checkinStartTime: "09:00",
  allowedLatitude: null,
  allowedLongitude: null,
  geolocationRadiusMeters: 100,
};

const CONFIG_KEY = "mr_master_config";

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from("mr_master_config")
      .select("*")
      .eq("config_key", CONFIG_KEY)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { message: "Error fetching config", error: error.message },
        { status: 500 },
      );
    }

    if (!data) {
      // No config exists yet — return defaults
      return NextResponse.json({ config: DEFAULT_CONFIG });
    }

    return NextResponse.json({ config: mapConfig(data as ConfigRow) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ message: "Internal Server Error", error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as {
      dailyLimit?: number;
      weeklyAvailability?: boolean[];
      perDeviceDuplicateRestriction?: boolean;
      checkinStartTime?: string;
      allowedLatitude?: number | null;
      allowedLongitude?: number | null;
      geolocationRadiusMeters?: number;
    };

    const payload = {
      daily_limit: body.dailyLimit ?? DEFAULT_CONFIG.dailyLimit,
      weekly_availability:
        body.weeklyAvailability ?? DEFAULT_CONFIG.weeklyAvailability,
      per_device_duplicate:
        body.perDeviceDuplicateRestriction ??
        DEFAULT_CONFIG.perDeviceDuplicateRestriction,
      checkin_start_time:
        body.checkinStartTime ?? DEFAULT_CONFIG.checkinStartTime,
      allowed_latitude:
        body.allowedLatitude ?? DEFAULT_CONFIG.allowedLatitude,
      allowed_longitude:
        body.allowedLongitude ?? DEFAULT_CONFIG.allowedLongitude,
      geolocation_radius_meters:
        body.geolocationRadiusMeters ?? DEFAULT_CONFIG.geolocationRadiusMeters,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabaseAdmin
      .from("mr_master_config")
      .upsert(
        { config_key: CONFIG_KEY, ...payload },
        { onConflict: "config_key" },
      )
      .select("*")
      .single();

    if (error) {
      return NextResponse.json(
        { message: "Error saving config", error: error.message },
        { status: 500 },
      );
    }

    return NextResponse.json({ config: mapConfig(data as ConfigRow) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ message: "Internal Server Error", error: message }, { status: 500 });
  }
}
