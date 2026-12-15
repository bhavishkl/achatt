"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type AvailableDate = {
  date: string;
  bookedCount: number;
  remainingSlots: number;
};

type Hospital = {
  company_id: string;
  company_name: string;
  available_dates: AvailableDate[];
  checkin_start_time: string | null;
  mr_visit_time: string | null;
  daily_slot_limit: number;
  latitude: number | null;
  longitude: number | null;
};

type BookingResult = {
  id: string;
  mr_name: string;
  phone: string;
  appointment_date: string;
  checkin_start_time: string;
  mr_visit_time: string;
};

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value: string | null) {
  if (!value) return "Not set";
  const [hour, minute] = value.split(":").map(Number);
  return new Date(2000, 0, 1, hour, minute).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export default function MrAppointmentPage() {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedHospital, setSelectedHospital] = useState<Hospital | null>(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [mrName, setMrName] = useState("");
  const [phone, setPhone] = useState("");
  const [place, setPlace] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locationMessage, setLocationMessage] = useState("");
  const [gettingLocation, setGettingLocation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingSuccess, setBookingSuccess] = useState<BookingResult | null>(null);

  const loadHospitals = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/mr-appointment/hospitals", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to fetch hospital appointments.");
      setHospitals(Array.isArray(result.hospitals) ? result.hospitals : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to fetch hospitals.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHospitals();
  }, [loadHospitals]);

  const openBooking = (hospital: Hospital, date: string) => {
    setSelectedHospital(hospital);
    setSelectedDate(date);
    setBookingError("");
    setLocationMessage("");
    setLatitude(null);
    setLongitude(null);
  };

  const closeBooking = () => {
    if (saving) return;
    setSelectedHospital(null);
    setBookingError("");
  };

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setLocationMessage("Location is not supported by this browser.");
      return;
    }
    setGettingLocation(true);
    setLocationMessage("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude);
        setLongitude(position.coords.longitude);
        setLocationMessage("Location attached to this appointment.");
        setGettingLocation(false);
      },
      (geoError) => {
        setLocationMessage(
          geoError.code === geoError.PERMISSION_DENIED
            ? "Location permission was denied. You can still book without sharing GPS."
            : "Could not get your location. You can still book without GPS."
        );
        setGettingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  };

  const submitBooking = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedHospital || saving) return;
    setSaving(true);
    setBookingError("");
    try {
      const response = await fetch("/api/mr-appointment/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: selectedHospital.company_id,
          mrName,
          phone,
          place,
          appointmentDate: selectedDate,
          latitude,
          longitude,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not book this appointment.");
      setBookingSuccess(result.appointment as BookingResult);
      setSelectedHospital(null);
      setMrName("");
      setPhone("");
      setPlace("");
      setLatitude(null);
      setLongitude(null);
      await loadHospitals();
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : "Could not book this appointment.");
      await loadHospitals();
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <p className="text-sm font-bold tracking-tight">Hospital Visits</p>
            <p className="text-xs text-slate-500">MR appointment booking</p>
          </div>
          <button
            type="button"
            onClick={() => void loadHospitals()}
            disabled={loading}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
          >
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Book an MR appointment</h1>
          <p className="mt-2 text-sm text-slate-600">
            Select a hospital and an available date. Appointment limits are updated from live bookings.
          </p>
        </div>

        {bookingSuccess && (
          <section className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5" aria-live="polite">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-bold text-emerald-900">Appointment request submitted</p>
                <p className="mt-1 text-sm text-emerald-800">
                  {bookingSuccess.mr_name}, your request has been saved successfully.
                </p>
              </div>
              <button type="button" onClick={() => setBookingSuccess(null)} className="text-sm font-semibold text-emerald-800">
                Dismiss
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div><p className="text-emerald-700">Booking ID</p><p className="break-all font-semibold text-emerald-950">{bookingSuccess.id.slice(0, 8).toUpperCase()}</p></div>
              <div><p className="text-emerald-700">Date</p><p className="font-semibold text-emerald-950">{formatDate(bookingSuccess.appointment_date)}</p></div>
              <div><p className="text-emerald-700">Check-in</p><p className="font-semibold text-emerald-950">{formatTime(bookingSuccess.checkin_start_time)}</p></div>
              <div><p className="text-emerald-700">MR visit</p><p className="font-semibold text-emerald-950">{formatTime(bookingSuccess.mr_visit_time)}</p></div>
            </div>
            <p className="mt-3 text-xs text-emerald-800">Status: Pending. Please keep your booking ID for reference.</p>
          </section>
        )}

        {loading && hospitals.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Loading hospitals…</div>
        )}

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <p>{error}</p>
            <button type="button" onClick={() => void loadHospitals()} className="mt-2 font-semibold underline">Try again</button>
          </div>
        )}

        {!loading && !error && hospitals.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <h2 className="font-semibold">No hospitals available</h2>
            <p className="mt-1 text-sm text-slate-500">No hospital has published MR appointment settings yet.</p>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {hospitals.map((hospital) => (
            <article key={hospital.company_id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">{hospital.company_name}</h2>
                  <p className="mt-1 text-xs text-slate-500">MR appointment schedule</p>
                </div>
                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                  {hospital.available_dates.length} date{hospital.available_dates.length === 1 ? "" : "s"}
                </span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Check-in starts</p>
                  <p className="mt-1 font-semibold">{formatTime(hospital.checkin_start_time)}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">MR visit time</p>
                  <p className="mt-1 font-semibold">{formatTime(hospital.mr_visit_time)}</p>
                </div>
                <div className="col-span-2 rounded-xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Daily appointment limit</p>
                  <p className="mt-1 font-semibold">{hospital.daily_slot_limit} appointments</p>
                </div>
              </div>

              <div className="mt-5">
                <h3 className="text-sm font-semibold">Choose an available date</h3>
                {hospital.available_dates.length > 0 ? (
                  <div className="mt-2 space-y-2">
                    {hospital.available_dates.map((date) => (
                      <div key={date.date} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
                        <div>
                          <p className="text-sm font-semibold">{formatDate(date.date)}</p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {date.remainingSlots} of {hospital.daily_slot_limit} slots left
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={date.remainingSlots <= 0}
                          onClick={() => openBooking(hospital, date.date)}
                          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                        >
                          {date.remainingSlots > 0 ? "Book appointment" : "Fully booked"}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-slate-500">No dates published.</p>
                )}
              </div>

              {hospital.latitude != null && hospital.longitude != null && (
                <a
                  href={`https://www.google.com/maps?q=${hospital.latitude},${hospital.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-5 inline-flex text-sm font-semibold text-blue-700 hover:text-blue-900"
                >
                  View hospital location ↗
                </a>
              )}
            </article>
          ))}
        </div>
      </section>

      {selectedHospital && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeBooking();
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="booking-title" className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="booking-title" className="text-xl font-bold">Appointment details</h2>
                <p className="mt-1 text-sm text-slate-600">{selectedHospital.company_name}</p>
                <p className="text-sm font-semibold text-blue-700">{formatDate(selectedDate)}</p>
              </div>
              <button type="button" onClick={closeBooking} disabled={saving} className="rounded-lg px-3 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100">Close</button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-sm">
              <div><p className="text-xs text-slate-500">Check-in starts</p><p className="font-semibold">{formatTime(selectedHospital.checkin_start_time)}</p></div>
              <div><p className="text-xs text-slate-500">MR visit time</p><p className="font-semibold">{formatTime(selectedHospital.mr_visit_time)}</p></div>
            </div>

            <form onSubmit={submitBooking} className="mt-5 space-y-4">
              <div>
                <label htmlFor="mr-name" className="mb-1 block text-sm font-medium">MR name</label>
                <input id="mr-name" required minLength={2} maxLength={120} value={mrName} onChange={(e) => setMrName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" placeholder="Enter your full name" />
              </div>
              <div>
                <label htmlFor="mr-phone" className="mb-1 block text-sm font-medium">Mobile number</label>
                <input id="mr-phone" required type="tel" inputMode="tel" maxLength={14} pattern="(?:\+91[- ]?)?[6-9][0-9]{9}" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" placeholder="10-digit mobile number" />
              </div>
              <div>
                <label htmlFor="mr-place" className="mb-1 block text-sm font-medium">City / place</label>
                <input id="mr-place" required minLength={2} maxLength={120} value={place} onChange={(e) => setPlace(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" placeholder="Enter your city or area" />
              </div>

              <div className="rounded-xl border border-slate-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">Share current GPS location</p>
                    <p className="text-xs text-slate-500">Optional — used to help the hospital identify your location.</p>
                  </div>
                  <button type="button" onClick={requestLocation} disabled={gettingLocation} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50">
                    {gettingLocation ? "Getting location…" : latitude !== null ? "Location added" : "Share location"}
                  </button>
                </div>
                {locationMessage && <p className="mt-2 text-xs text-slate-600">{locationMessage}</p>}
              </div>

              {bookingError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{bookingError}</p>}

              <button type="submit" disabled={saving} className="w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
                {saving ? "Submitting appointment…" : "Confirm appointment"}
              </button>
              <p className="text-center text-xs text-slate-500">Your appointment will be saved with Pending status.</p>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
