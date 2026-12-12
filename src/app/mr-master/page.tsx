"use client";

import { useCallback, useEffect, useState } from "react";

/* ============================================================
   Types
   ============================================================ */

interface MRCheckIn {
  id: string;
  deviceId: string;
  name: string;
  company: string;
  phone: string;
  date: string; // YYYY-MM-DD
  day: string;
  checkedInAt: string; // ISO timestamp
  createdAt: string;
  latitude: number | null;
  longitude: number | null;
  accuracyMeters: number | null;
  distanceFromAllowedMeters: number | null;
}

interface MRMasterConfig {
  dailyLimit: number;
  weeklyAvailability: boolean[]; // index 0 = Sunday … 6 = Saturday
  perDeviceDuplicateRestriction: boolean;
  checkinStartTime: string; // HH:mm, e.g. "09:00" (24-hour IST)
  allowedLatitude: number | null;
  allowedLongitude: number | null;
  geolocationRadiusMeters: number;
}

const DEFAULT_CONFIG: MRMasterConfig = {
  dailyLimit: 5,
  weeklyAvailability: [true, true, true, true, true, true, true],
  perDeviceDuplicateRestriction: true,
  checkinStartTime: "09:00",
  allowedLatitude: null,
  allowedLongitude: null,
  geolocationRadiusMeters: 100,
};

const STORAGE_DEVICE = "mr_master_device_id";
const API_BASE = "/api/mr-master-checkins";
const CONFIG_API_BASE = "/api/mr-master-config";

/* ============================================================
   Helpers — Indian Standard Time (UTC+5:30)
   ============================================================ */

const getISTDate = () => {
  const now = new Date();
  const istOffsetMs = 5 * 60 * 60 * 1000 + 30 * 60 * 1000;
  return new Date(now.getTime() + istOffsetMs);
};

const todayDate = () => getISTDate().toISOString().split("T")[0];
const todayDayName = () =>
  getISTDate().toLocaleDateString("en-IN", {
    weekday: "long",
    timeZone: "Asia/Kolkata",
  });
const todayDayIndex = () => getISTDate().getDay(); // 0 = Sun … 6 = Sat

// Current IST time as "HH:mm" (24-hour) for comparison
const getISTTime24 = () => {
  const d = getISTDate();
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
};

// Current IST time as 12-hour format for display
const getISTTime12 = () => {
  const d = getISTDate();
  let hours = d.getUTCHours();
  const minutes = d.getUTCMinutes();
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${ampm}`;
};

const nowTime12 = getISTTime12;

const getDeviceId = (): string => {
  if (typeof window === "undefined") return "";
  let id = localStorage.getItem(STORAGE_DEVICE);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(STORAGE_DEVICE, id);
  }
  return id;
};

const isWithinLast30Days = (dateStr: string) => {
  const d = new Date(`${dateStr}T00:00:00`);
  const now = getISTDate();
  now.setUTCHours(0, 0, 0, 0);
  const diffMs = now.getTime() - d.getTime();
  return diffMs >= 0 && diffMs <= 30 * 24 * 60 * 60 * 1000;
};

const normalize = (value: string) => value.trim().toLowerCase();

// Haversine distance in meters between two lat/lon points
const haversineDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

function classNames(...classes: (string | boolean | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

/* ============================================================
   Page
   ============================================================ */

export default function MRMasterPage() {
  const deviceId = getDeviceId();

  const [config, setConfig] = useState<MRMasterConfig>(DEFAULT_CONFIG);

  const [checkins, setCheckins] = useState<MRCheckIn[]>([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({ name: "", company: "", phone: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Settings visibility — hidden by default, toggled with Ctrl+M
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Modal state for popup feedback
  const [modal, setModal] = useState<{
    type: "success" | "error";
    title: string;
    body: string;
  } | null>(null);

  // Geolocation state
  const [geoStatus, setGeoStatus] = useState<"idle" | "requesting" | "granted" | "denied">("idle");
  const [currentLocation, setCurrentLocation] = useState<{
    latitude: number;
    longitude: number;
    accuracy: number;
  } | null>(null);

  const date = todayDate();
  const day = todayDayName();
  const dayIndex = todayDayIndex();
  const istTime24 = getISTTime24();
  const istTime12 = getISTTime12();

  const clearMessages = () => { setMessage(""); setError(""); };

  const handleChange =
    (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setForm((prev) => ({ ...prev, [key]: e.target.value }));
    };

  /* ---- Fetch config from backend ---- */
  const loadConfig = useCallback(async () => {
    try {
      const response = await fetch(CONFIG_API_BASE);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to load config");
      }
      setConfig(data.config as MRMasterConfig);
    } catch {
      // If API fails, keep DEFAULT_CONFIG
    }
  }, []);

  /* ---- Fetch check-ins from backend ---- */
  const loadCheckins = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}?deviceId=${encodeURIComponent(deviceId)}`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to load check-ins");
      }
      setCheckins((data.checkins ?? []) as MRCheckIn[]);
    } catch (loadError: unknown) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load check-ins");
    } finally {
      setLoading(false);
    }
  }, [deviceId]);

  useEffect(() => {
    loadConfig();
    loadCheckins();
  }, [loadConfig, loadCheckins]);

  /* ---- Ctrl+M to toggle settings ---- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "m") {
        e.preventDefault();
        setSettingsOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* ---- Modal helpers ---- */
  const showError = useCallback((title: string, body: string) => {
    setModal({ type: "error", title, body });
  }, []);

  const showSuccess = useCallback((title: string, body: string) => {
    setModal({ type: "success", title, body });
  }, []);

  const closeModal = () => setModal(null);

  /* ---- Geolocation helpers ---- */
  const requestLocation = useCallback((): Promise<{
    latitude: number;
    longitude: number;
    accuracy: number;
  }> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported by this browser."));
        return;
      }
      setGeoStatus("requesting");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGeoStatus("granted");
          setCurrentLocation({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          });
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          });
        },
        (err) => {
          setGeoStatus("denied");
          reject(new Error(err.message || "Location access denied."));
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
      );
    });
  }, []);

  const isGeolocationConfigured =
    config.allowedLatitude != null && config.allowedLongitude != null;

  /* ---- Validation helpers (client-side pre-check) ---- */
  const todaysCheckins = checkins.filter((c) => c.date === date);
  const todaysCount = todaysCheckins.length;

  const isDeviceDuplicateToday = () =>
    todaysCheckins.some((c) => c.deviceId === deviceId);

  const phoneCheckinsLast30 = (phone: string) =>
    checkins.filter(
      (c) =>
        normalize(c.phone) === normalize(phone) &&
        isWithinLast30Days(c.date),
    );

  const isSameNameCompanyInLast30 = (
    phone: string,
    name: string,
    company: string,
  ) =>
    phoneCheckinsLast30(phone).some(
      (c) =>
        normalize(c.name) === normalize(name) &&
        normalize(c.company) === normalize(company),
    );

  const handleCheckIn = async () => {
    clearMessages();
    closeModal();

    const name = form.name.trim();
    const company = form.company.trim();
    const phone = form.phone.trim();

    if (!name) {
      showError("MR name is required", "Please enter the MR name.");
      return;
    }
    if (!company) {
      showError("Company is required", "Please enter the company name.");
      return;
    }
    if (!phone) {
      showError("Phone number is required", "Please enter the phone number.");
      return;
    }

    // 1. Weekly availability for today
    if (!config.weeklyAvailability[dayIndex]) {
      showError(
        "Check-ins disabled for today",
        `Check-ins are not available on ${day}. Weekly availability is disabled for this day.`,
      );
      return;
    }

    // 1.5. Check-in start time — check-ins allowed only at or after this time (IST)
    if (config.checkinStartTime && istTime24 < config.checkinStartTime) {
      showError(
        "Check-in not yet open",
        `Check-ins for today open at ${config.checkinStartTime}. Current IST time is ${istTime12}.`,
      );
      return;
    }

    // 2. Daily limit
    if (config.dailyLimit > 0 && todaysCount >= config.dailyLimit) {
      showError(
        "Daily limit reached",
        `Daily check-in limit of ${config.dailyLimit} for ${date} has been reached.`,
      );
      return;
    }

    // 3. One entry only per day from 1 device, even if phone number differs
    if (isDeviceDuplicateToday()) {
      showError(
        "Device daily duplicate",
        "This device has already checked in today. Only one check-in per device per day is allowed.",
      );
      return;
    }

    // 4. Per-device duplicate restriction (same phone, same device, once per day)
    if (
      config.perDeviceDuplicateRestriction &&
      todaysCheckins.some((c) => c.deviceId === deviceId && normalize(c.phone) === normalize(phone))
    ) {
      showError(
        "Duplicate check-in on this device",
        "This device has already checked in with this phone number today.",
      );
      return;
    }

    // 5. Duplicate lookup: same phone + same name + same company in last 30 days
    if (isSameNameCompanyInLast30(phone, name, company)) {
      showError(
        "Duplicate check-in in last 30 days",
        "A check-in with the same phone number, name and company already exists in the last 30 days.",
      );
      return;
    }

    // 6. Only 2 check-ins in last 30 days allowed per phone number
    const recentCount = phoneCheckinsLast30(phone).length;
    if (recentCount >= 2) {
      showError(
        "30-day check-in limit reached",
        `Maximum of 2 check-ins allowed in the last 30 days for this phone number (currently ${recentCount}).`,
      );
      return;
    }

    // 7. Geolocation — if allowed location is configured, prompt for GPS and check distance
    let latitude: number | null = null;
    let longitude: number | null = null;
    let accuracyMeters: number | null = null;

    if (isGeolocationConfigured) {
      try {
        const loc = await requestLocation();
        latitude = loc.latitude;
        longitude = loc.longitude;
        accuracyMeters = loc.accuracy;

        const distance = haversineDistance(
          config.allowedLatitude!,
          config.allowedLongitude!,
          latitude,
          longitude,
        );

        if (distance > config.geolocationRadiusMeters) {
          showError(
            "You are too far from the allowed location",
            `You are ${Math.round(distance)} meters away. Maximum allowed: ${config.geolocationRadiusMeters} meters.`,
          );
          return;
        }
      } catch (geoError: unknown) {
        showError(
          "GPS permission required",
          `Location access is needed for check-in. ${geoError instanceof Error ? geoError.message : "Unknown error"}`,
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const response = await fetch(API_BASE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId,
          name,
          company,
          phone,
          date,
          day,
          checkinStartTime: config.checkinStartTime,
          latitude,
          longitude,
          accuracyMeters,
          allowedLatitude: config.allowedLatitude,
          allowedLongitude: config.allowedLongitude,
          geolocationRadiusMeters: config.geolocationRadiusMeters,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        showError(
          data.title || "Check-in blocked",
          data.message || "Failed to save check-in.",
        );
        return;
      }

      setCheckins([data.checkin as MRCheckIn, ...checkins]);
      setForm({ name: "", company: "", phone: "" });
      showSuccess(
        "Check-in saved",
        `Checked in for ${name} on ${date} (${day}) at ${istTime12}.`,
      );
    } catch {
      showError("Storage error", "Failed to save check-in to the server.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveConfig = async () => {
    clearMessages();
    closeModal();
    try {
      const response = await fetch(CONFIG_API_BASE, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dailyLimit: config.dailyLimit,
          weeklyAvailability: config.weeklyAvailability,
          perDeviceDuplicateRestriction: config.perDeviceDuplicateRestriction,
          checkinStartTime: config.checkinStartTime,
          allowedLatitude: config.allowedLatitude,
          allowedLongitude: config.allowedLongitude,
          geolocationRadiusMeters: config.geolocationRadiusMeters,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to save settings");
      }
      showSuccess("Settings saved", "MR master settings have been saved to the database.");
    } catch {
      showError("Storage error", "Failed to save settings to the database.");
    }
  };

  const handleDeleteCheckIn = async (id: string) => {
    closeModal();
    try {
      const response = await fetch(`${API_BASE}/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json();
        showError("Delete failed", data.message || "Failed to delete check-in.");
        return;
      }
      setCheckins(checkins.filter((c) => c.id !== id));
      showSuccess("Deleted", "Check-in record deleted.");
    } catch {
      showError("Delete failed", "Failed to delete check-in.");
    }
  };

  const handleClearAll = async () => {
    closeModal();
    if (
      window.confirm(
        "Clear all check-in records and reset settings from local storage?",
      )
    ) {
      for (const c of checkins) {
        await fetch(`${API_BASE}/${c.id}`, { method: "DELETE" }).catch(() => {
          // ignore individual delete failures during bulk clear
        });
      }
      // Reset config to defaults via API
      await fetch(CONFIG_API_BASE, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(DEFAULT_CONFIG),
      });
      setConfig(DEFAULT_CONFIG);
      setCheckins([]);
      showSuccess("Records cleared", "All check-in records and settings cleared.");
    }
  };

  const handleUseMyLocation = async () => {
    try {
      setGeoStatus("requesting");
      const loc = await requestLocation();
      setConfig((prev) => ({
        ...prev,
        allowedLatitude: loc.latitude,
        allowedLongitude: loc.longitude,
      }));
      showSuccess("Location saved", "Your current location is now the allowed check-in location.");
    } catch (err: unknown) {
      showError(
        "Failed to get location",
        err instanceof Error ? err.message : "Unable to access GPS.",
      );
    }
  };

  const recentCheckins = [...checkins]
    .sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt))
    .filter((c) => isWithinLast30Days(c.date));

  const toggleDay = (index: number) => {
    const next = [...config.weeklyAvailability];
    next[index] = !next[index];
    setConfig((prev) => ({ ...prev, weeklyAvailability: next }));
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-xl bg-indigo-600/10 px-3 py-1.5 border border-indigo-600/30 text-xs font-semibold text-indigo-400 tracking-wide uppercase">
          MR Master
        </div>
        <h1 className="mt-2 text-2xl font-bold text-white">MR Check-in Controls</h1>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}
      {message && (
        <div className="mb-6 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 text-sm text-indigo-300">
          {message}
        </div>
      )}

      {/* Check-in form card */}
      <div className="rounded-xl border border-neutral-800 bg-neutral-900 p-6 sm:p-8 shadow-xl mb-8">
        <h2 className="mb-4 text-sm font-semibold text-neutral-300 uppercase tracking-wider">
          Check in MR
        </h2>
        <p className="mb-4 text-xs text-neutral-500">
          Device: {deviceId.slice(0, 8)}…&nbsp;|&nbsp; Today:&nbsp;
          <span className="text-white font-mono">{date} ({day})</span>&nbsp;|&nbsp;
          IST: <span className="text-white font-mono">{istTime12}</span>
        </p>

        {loading && (
          <p className="text-xs text-neutral-500 mb-4">Loading check-ins…</p>
        )}

        {!loading && (
          <form onSubmit={(e) => e.preventDefault()} className="space-y-3">
            <div>
              <label className="block mb-1.5 text-xs font-medium text-neutral-400">
                MR name <span className="text-red-500">*</span>
              </label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange("name")}
                placeholder="e.g. John Smith"
                className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block mb-1.5 text-xs font-medium text-neutral-400">
                Company <span className="text-red-500">*</span>
              </label>
              <input
                name="company"
                value={form.company}
                onChange={handleChange("company")}
                placeholder="e.g. Pharma Company"
                className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block mb-1.5 text-xs font-medium text-neutral-400">
                Phone number <span className="text-red-500">*</span>
              </label>
              <input
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange("phone")}
                placeholder="e.g. 9876543210"
                className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="pt-4 border-t border-neutral-800">
              <button
                type="submit"
                onClick={handleCheckIn}
                disabled={submitting}
                className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? "Checking in…" : "Check In"}
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 text-xs text-neutral-400 grid grid-cols-2 gap-4">
          <div>
            <p className="text-[10px] font-medium text-neutral-500 uppercase tracking-wider mb-1">
              Availability
            </p>
            <p className={classNames("text-sm font-medium", config.weeklyAvailability[dayIndex] ? "text-indigo-400" : "text-red-400")}>
              {config.weeklyAvailability[dayIndex] ? `Open (${day})` : `Closed (${day})`}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-medium text-neutral-500 uppercase tracking-wider mb-1">
              Check-in starts at
            </p>
            <p className="text-sm font-medium text-white font-mono">
              {config.checkinStartTime} IST
            </p>
          </div>
        </div>

        {isGeolocationConfigured && (
          <div className="mt-4 rounded-lg border border-neutral-800 bg-[#0b0c10]/50 p-3">
            <p className="text-xs font-medium text-neutral-400 uppercase tracking-wider mb-2">
              Geolocation
            </p>
            <p className="text-xs text-neutral-300">
              Allowed location:{" "}
              <span className="text-white font-mono">
                {config.allowedLatitude?.toFixed(4)}, {config.allowedLongitude?.toFixed(4)}
              </span>{" "}
              (radius: {config.geolocationRadiusMeters}m)
            </p>
            <p className="text-xs text-neutral-300">
              {currentLocation ? (
                <>
                  Your location:{" "}
                  <span className="text-white font-mono">
                    {currentLocation.latitude.toFixed(4)}, {currentLocation.longitude.toFixed(4)}
                  </span>{" "}
                  (accuracy ±{Math.round(currentLocation.accuracy)}m)
                </>
              ) : (
                "GPS permission will be requested on check-in."
              )}
            </p>
          </div>
        )}
      </div>

      {/* Settings card — hidden by default, opened with Ctrl+M */}
      {settingsOpen && (
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-6 sm:p-8 shadow-xl mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-indigo-400 uppercase tracking-wider">
              Controls
            </h2>
            <button
              onClick={() => setSettingsOpen(false)}
              className="text-xs font-medium text-indigo-400 hover:text-indigo-300 underline"
            >
              Close (Ctrl+M)
            </button>
          </div>
          <div className="space-y-4">
            <div>
              <label className="block mb-2 text-xs font-medium text-neutral-400">
                Daily check-in limit
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min="0"
                  value={config.dailyLimit}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setConfig((prev) => ({
                      ...prev,
                      dailyLimit: Number.isNaN(v) ? 0 : v,
                    }));
                  }}
                  className="w-24 rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-sm text-neutral-500">
                  {config.dailyLimit === 0 ? "Unlimited" : `max per day`}
                </span>
              </div>
            </div>

            <div>
              <label className="block mb-2 text-xs font-medium text-neutral-400">
                Check-in start time (IST, 24-hour)
              </label>
              <input
                type="time"
                value={config.checkinStartTime}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, checkinStartTime: e.target.value }))
                }
                className="w-32 rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <span className="text-sm text-neutral-500 ml-2">
                Check-ins allowed only at or after this time
              </span>
            </div>

            <div className="pt-3 border-t border-neutral-800">
              <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-3">
                Geolocation (allowed check-in location)
              </h3>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="block mb-1 text-xs font-medium text-neutral-400">
                    Allowed latitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={config.allowedLatitude ?? ""}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setConfig((prev) => ({
                        ...prev,
                        allowedLatitude: Number.isNaN(v) ? null : v,
                      }));
                    }}
                    placeholder="e.g. 19.0760"
                    className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-xs font-medium text-neutral-400">
                    Allowed longitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={config.allowedLongitude ?? ""}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setConfig((prev) => ({
                        ...prev,
                        allowedLongitude: Number.isNaN(v) ? null : v,
                      }));
                    }}
                    placeholder="e.g. 72.8777"
                    className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3 mb-3">
                <input
                  type="number"
                  step="1"
                  min="1"
                  value={config.geolocationRadiusMeters}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setConfig((prev) => ({
                      ...prev,
                      geolocationRadiusMeters: Number.isNaN(v) || v < 1 ? 100 : v,
                    }));
                  }}
                  className="w-24 rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-sm text-neutral-500">
                  Allowed radius (meters)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleUseMyLocation}
                  disabled={geoStatus === "requesting"}
                  className="flex-1 rounded-lg bg-neutral-700 px-3 py-2 text-xs font-medium text-white transition hover:bg-neutral-600 disabled:opacity-50"
                >
                  {geoStatus === "requesting" ? "Fetching…" : "Use my current location"}
                </button>
                <span className="text-[10px] text-neutral-500">
                  Sets allowed location to your current GPS
                </span>
              </div>
              <p className="text-[10px] text-neutral-500">
                Leave latitude/longitude empty to disable geolocation check.
              </p>
            </div>

            <div>
              <label className="block mb-2 text-xs font-medium text-neutral-400">
                Weekly availability (independent per day)
              </label>
              <div className="grid grid-cols-7 gap-2 text-xs">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                  (label, index) => (
                    <div key={label} className="flex flex-col items-center gap-1">
                      <label className="text-neutral-400">
                        <input
                          type="checkbox"
                          checked={config.weeklyAvailability[index]}
                          onChange={() => toggleDay(index)}
                          className="rounded border-neutral-700 bg-[#0b0c10] text-indigo-600 focus:ring-indigo-500"
                        />
                      </label>
                      <span className={classNames(
                        "text-[10px] font-medium",
                        config.weeklyAvailability[index]
                          ? "text-indigo-400"
                          : "text-neutral-600",
                      )}>
                        {label}
                      </span>
                    </div>
                  ),
                )}
              </div>
              <p className="mt-2 text-[11px] text-neutral-500">
                {config.weeklyAvailability[dayIndex]
                  ? `Today (${day}) is open for check-ins.`
                  : `Today (${day}) is CLOSED for check-ins.`}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={config.perDeviceDuplicateRestriction}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    perDeviceDuplicateRestriction: e.target.checked,
                  }))
                }
                className="rounded border-neutral-700 bg-[#0b0c10] text-indigo-600 focus:ring-indigo-500"
              />
              <label className="text-sm text-neutral-300 cursor-pointer">
                Restrict duplicate check-ins per device (same phone, same device,
                once per day)
              </label>
            </div>

            <div className="pt-4 border-t border-neutral-800 flex gap-3">
              <button
                onClick={handleSaveConfig}
                className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
              >
                Save settings
              </button>
              <button
                onClick={handleClearAll}
                className="rounded-lg border border-neutral-700 bg-[#0b0c10] px-4 py-2.5 text-sm font-medium text-neutral-400 transition hover:bg-neutral-800"
              >
                Clear all
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recent records */}
      {checkins.length > 0 && (
        <div className="rounded-xl border border-neutral-800 bg-neutral-900 p-6 sm:p-8 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-neutral-300 uppercase tracking-wider">
              Recent check-ins (last 30 days)
            </h2>
            <p className="text-xs text-neutral-500">{checkins.length} total</p>
          </div>

          <div className="rounded-lg border border-neutral-800 bg-[#0b0c10]/50 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-neutral-800/50">
                  <th className="px-3 py-2 text-left text-xs font-medium text-neutral-400">
                    Name
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-neutral-400">
                    Company
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-neutral-400">
                    Phone
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-neutral-400">
                    Date / Day
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-neutral-400">
                    Time (IST)
                  </th>
                  {settingsOpen && (
                    <>
                      <th className="px-3 py-2 text-left text-xs font-medium text-neutral-400">
                        Distance
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-neutral-400">
                        Action
                      </th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800">
                {recentCheckins.map((c) => {
                  const checkedAt = new Date(c.checkedInAt);
                  const istOffsetMs = 5 * 60 * 60 * 1000 + 30 * 60 * 1000;
                  const istDate = new Date(checkedAt.getTime() + istOffsetMs);
                  let istHours = istDate.getUTCHours();
                  const istMinutes = istDate.getUTCMinutes();
                  const istAmPm = istHours >= 12 ? "PM" : "AM";
                  istHours = istHours % 12 || 12;
                  const istTimeStr = `${String(istHours).padStart(2, "0")}:${String(istMinutes).padStart(2, "0")} ${istAmPm}`;

                  return (
                    <tr key={c.id} className="hover:bg-neutral-800/30">
                      <td className="px-3 py-2 text-neutral-300">{c.name}</td>
                      <td className="px-3 py-2 text-neutral-300 truncate" title={c.company}>
                        {c.company}
                      </td>
                      <td className="px-3 py-2 text-neutral-300 font-mono">{c.phone}</td>
                      <td className="px-3 py-2 text-neutral-300">
                        {c.date} ({c.day})
                      </td>
                      <td className="px-3 py-2 text-neutral-300 font-mono">
                        {istTimeStr}
                      </td>
                      {settingsOpen && (
                        <>
                          <td className="px-3 py-2 text-neutral-400 text-xs">
                            {c.distanceFromAllowedMeters != null
                              ? `${Math.round(c.distanceFromAllowedMeters)}m`
                              : "—"}
                          </td>
                          <td className="px-3 py-2">
                            <button
                              onClick={() => handleDeleteCheckIn(c.id)}
                              className="rounded bg-red-600/20 px-2 py-1.5 text-xs font-medium text-red-400 hover:bg-red-600/40 hover:text-red-300 transition"
                            >
                              Delete
                            </button>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="mt-6 text-xs text-neutral-500">
        Check-in records are stored in the Supabase database. Settings are kept
        in local storage only.
      </p>

      {/* Popup modal for errors and success feedback */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="absolute inset-0 z-10 bg-black/60"
            onClick={closeModal}
            aria-hidden="true"
          />
          <div
            className={classNames(
              "relative z-20 w-full max-w-md rounded-xl border p-6 shadow-2xl",
              modal.type === "error"
                ? "border-red-500/30 bg-red-500/5 text-red-300"
                : "border-indigo-500/30 bg-indigo-500/5 text-indigo-300",
            )}
          >
            <div className="flex items-start gap-3 mb-3">
              <div className={classNames("flex-shrink-0 mt-0.5", modal.type === "error" ? "text-red-500" : "text-indigo-500")}>
                {modal.type === "error" ? (
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clip-rule="evenodd" /></svg>
                ) : (
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l1 1a1 1 0 001.414 0l4-4a1 1 0 000-1.414z" clip-rule="evenodd" /></svg>
                )}
              </div>
              <div>
                <h3 className="text-sm font-semibold">{modal.title}</h3>
                <p className="mt-1 text-sm">{modal.body}</p>
              </div>
            </div>
            <div className="pt-3 flex justify-end">
              <button
                onClick={closeModal}
                className={classNames(
                  "rounded-lg px-4 py-2 text-sm font-medium transition uppercase tracking-wide",
                  modal.type === "error"
                    ? "bg-red-600 text-white hover:bg-red-700"
                    : "bg-indigo-600 text-white hover:bg-indigo-700",
                )}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
