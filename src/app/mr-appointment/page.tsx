"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type AvailableDate = { date: string; bookedCount: number; remainingSlots: number };
type Hospital = {
  company_id: string; company_name: string; available_dates: AvailableDate[];
  checkin_start_time: string | null; mr_visit_time: string | null;
  daily_slot_limit: number; latitude: number | null; longitude: number | null;
};
type DeviceAppointment = { id: string; company_id: string; mr_name: string; phone: string; appointment_date: string; checkin_start_time: string; mr_visit_time: string; status: string; created_at: string; company_name?: string };
type BookingResult = {
  id: string; mr_name: string; appointment_date: string;
  checkin_start_time: string; mr_visit_time: string;
};

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
  });
}
function formatTime(value: string | null) {
  if (!value) return "Not set";
  const [hour, minute] = value.split(":").map(Number);
  return new Date(2000, 0, 1, hour, minute).toLocaleTimeString("en-IN", {
    hour: "numeric", minute: "2-digit", hour12: true,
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
  const [gps, setGps] = useState<{ latitude: number; longitude: number; accuracy: number } | null>(null);
  const [locationMessage, setLocationMessage] = useState("");
  const [gettingLocation, setGettingLocation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingSuccess, setBookingSuccess] = useState<BookingResult | null>(null);
  const [deviceId, setDeviceId] = useState("");
  const [deviceEntries, setDeviceEntries] = useState<DeviceAppointment[]>([]);
  const [deviceEntriesLoading, setDeviceEntriesLoading] = useState(false);
  const [deviceEntriesError, setDeviceEntriesError] = useState("");
  const [exitingEntry, setExitingEntry] = useState("");

  const loadHospitals = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/mr-appointment/hospitals", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to fetch hospital appointments.");
      setHospitals(Array.isArray(result.hospitals) ? result.hospitals : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to fetch hospitals.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void loadHospitals(); }, [loadHospitals]);

  useEffect(() => {
    let id = localStorage.getItem("achatt_mr_device_id");
    if (!id) {
      id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); });
      localStorage.setItem("achatt_mr_device_id", id);
    }
    setDeviceId(id);
  }, []);

  const loadDeviceEntries = useCallback(async (id: string) => {
    if (!id) return;
    setDeviceEntriesLoading(true); setDeviceEntriesError("");
    try {
      const response = await fetch(`/api/mr-appointment/device-entries?deviceId=${encodeURIComponent(id)}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to load this device appointments.");
      setDeviceEntries(Array.isArray(result.appointments) ? result.appointments : []);
    } catch (error) { setDeviceEntriesError(error instanceof Error ? error.message : "Unable to load appointments."); }
    finally { setDeviceEntriesLoading(false); }
  }, []);

  useEffect(() => { if (deviceId) void loadDeviceEntries(deviceId); }, [deviceId, loadDeviceEntries]);

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationMessage("This browser does not support GPS location."); return;
    }
    setGettingLocation(true); setGps(null); setLocationMessage("Acquiring a precise GPS fix…");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const accuracy = position.coords.accuracy;
        if (accuracy > 100) {
          setGps(null);
          setLocationMessage(`GPS accuracy is ${Math.round(accuracy)} m. Required: 100 m or better. Move outdoors and retry.`);
        } else {
          setGps({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy,
          });
          setLocationMessage(`GPS verified: ±${Math.round(accuracy)} m accuracy. Checking hospital distance when you submit.`);
        }
        setGettingLocation(false);
      },
      (geoError) => {
        setGps(null);
        setLocationMessage(geoError.code === geoError.PERMISSION_DENIED
          ? "GPS permission denied. Enable location permission to book."
          : "Unable to get a precise GPS fix. Turn on device location and retry.");
        setGettingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 30000, maximumAge: 0 }
    );
  }, []);

  const openBooking = (hospital: Hospital, date: string) => {
    setSelectedHospital(hospital); setSelectedDate(date);
    setBookingError(""); setGps(null); setLocationMessage("");
    requestLocation();
  };

  const closeBooking = () => {
    if (saving) return;
    setSelectedHospital(null); setBookingError(""); setGps(null);
  };

  const submitBooking = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedHospital || saving) return;
    if (!gps || gps.accuracy > 100) {
      setBookingError("A GPS fix with accuracy of 100 metres or better is required."); return;
    }
    setSaving(true); setBookingError("");
    try {
      const response = await fetch("/api/mr-appointment/book", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: selectedHospital.company_id, mrName, phone,
          appointmentDate: selectedDate, deviceId, latitude: gps.latitude,
          longitude: gps.longitude, locationAccuracy: gps.accuracy,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not book this appointment.");
      setBookingSuccess(result.appointment as BookingResult);
      await loadDeviceEntries(deviceId);
      setSelectedHospital(null); setMrName(""); setPhone(""); setGps(null);
      await loadHospitals();
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : "Could not book this appointment.");
      await loadHospitals();
    } finally { setSaving(false); }
  };

  const exitAppointment = async (appointmentId: string) => {
    if (!window.confirm("Exit this appointment? It will be marked cancelled and the slot released.")) return;
    setExitingEntry(appointmentId);
    setDeviceEntriesError("");
    try {
      const response = await fetch("/api/mr-appointment/exit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId, deviceId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not exit appointment.");
      await loadDeviceEntries(deviceId);
      await loadHospitals();
    } catch (error) {
      setDeviceEntriesError(error instanceof Error ? error.message : "Could not exit appointment.");
    } finally {
      setExitingEntry("");
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div><p className="text-sm font-bold">Hospital Visits</p><p className="text-xs text-slate-500">MR appointment booking</p></div>
          <button type="button" onClick={() => void loadHospitals()} disabled={loading} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50">{loading ? "Refreshing…" : "Refresh"}</button>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold sm:text-3xl">Book an MR appointment</h1>
          <p className="mt-2 text-sm text-slate-600">Bookings are accepted only when your GPS is accurate to 100 metres or better and you are within 100 metres of the hospital.</p>
        </div>

        {bookingSuccess && <section className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5" aria-live="polite">
          <p className="font-bold text-emerald-900">Appointment request submitted</p>
          <p className="mt-1 text-sm text-emerald-800">{bookingSuccess.mr_name}, your appointment is saved.</p>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><p className="text-emerald-700">Booking ID</p><p className="break-all font-semibold">{bookingSuccess.id.slice(0, 8).toUpperCase()}</p></div>
            <div><p className="text-emerald-700">Date</p><p className="font-semibold">{formatDate(bookingSuccess.appointment_date)}</p></div>
            <div><p className="text-emerald-700">Check-in</p><p className="font-semibold">{formatTime(bookingSuccess.checkin_start_time)}</p></div>
            <div><p className="text-emerald-700">MR visit</p><p className="font-semibold">{formatTime(bookingSuccess.mr_visit_time)}</p></div>
          </div>
          <p className="mt-3 text-xs text-emerald-800">Status: Pending.</p>
          <button type="button" onClick={() => setBookingSuccess(null)} className="mt-2 text-sm font-semibold text-emerald-800 underline">Dismiss</button>
        </section>}

        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">Your device appointments</h2><p className="mt-1 text-xs text-slate-500">Appointments created from this browser/device.</p></div><button type="button" onClick={() => void loadDeviceEntries(deviceId)} disabled={!deviceId || deviceEntriesLoading} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50">{deviceEntriesLoading ? "Loading…" : "Refresh"}</button></div>
          {deviceEntriesError && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{deviceEntriesError}</p>}
          {deviceEntriesLoading && deviceEntries.length === 0 ? <p className="mt-3 text-sm text-slate-500">Loading your entries…</p> :
            deviceEntries.length === 0 ? <p className="mt-3 text-sm text-slate-500">No appointments booked from this device yet.</p> :
            <div className="mt-3 divide-y divide-slate-100">{deviceEntries.map((entry) => <div key={entry.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div><p className="font-semibold">{entry.mr_name} · {entry.company_name || "Hospital"}</p><p className="mt-1 text-sm text-slate-600">{formatDate(entry.appointment_date)} · Check-in {formatTime(entry.checkin_start_time)} · Visit {formatTime(entry.mr_visit_time)}</p><p className="mt-1 text-xs text-slate-500">Booking {entry.id.slice(0, 8).toUpperCase()} · {entry.status}</p></div>
              {["pending", "confirmed"].includes(entry.status) && <button type="button" onClick={() => void exitAppointment(entry.id)} disabled={exitingEntry === entry.id} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">{exitingEntry === entry.id ? "Exiting…" : "Exit appointment"}</button>}
            </div>)}</div>}
        </section>

        {loading && hospitals.length === 0 && <div className="rounded-2xl border bg-white p-6 text-sm text-slate-600">Loading hospitals…</div>}
        {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}<button type="button" onClick={() => void loadHospitals()} className="ml-2 font-semibold underline">Try again</button></div>}
        {!loading && !error && hospitals.length === 0 && <div className="rounded-2xl border bg-white p-8 text-center"><h2 className="font-semibold">No hospitals available</h2><p className="mt-1 text-sm text-slate-500">No hospital has published MR appointment settings yet.</p></div>}

        <div className="grid gap-4 md:grid-cols-2">
          {hospitals.map((hospital) => <article key={hospital.company_id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-bold">{hospital.company_name}</h2><p className="mt-1 text-xs text-slate-500">MR appointment schedule</p></div><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">{hospital.available_dates.length} dates</span></div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Check-in starts</p><p className="mt-1 font-semibold">{formatTime(hospital.checkin_start_time)}</p></div>
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">MR visit time</p><p className="mt-1 font-semibold">{formatTime(hospital.mr_visit_time)}</p></div>
              <div className="col-span-2 rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Daily appointment limit</p><p className="mt-1 font-semibold">{hospital.daily_slot_limit} appointments</p></div>
            </div>
            <div className="mt-5"><h3 className="text-sm font-semibold">Choose an available date</h3>
              {hospital.available_dates.length ? <div className="mt-2 space-y-2">{hospital.available_dates.map((date) => <div key={date.date} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
                <div><p className="text-sm font-semibold">{formatDate(date.date)}</p><p className="mt-0.5 text-xs text-slate-500">{date.remainingSlots} of {hospital.daily_slot_limit} slots left</p></div>
                <button type="button" disabled={date.remainingSlots <= 0 || hospital.latitude == null || hospital.longitude == null} onClick={() => openBooking(hospital, date.date)} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300">{hospital.latitude == null || hospital.longitude == null ? "Location unavailable" : date.remainingSlots > 0 ? "Book appointment" : "Fully booked"}</button>
              </div>)}</div> : <p className="mt-2 text-sm text-slate-500">No dates published.</p>}
            </div>
            {hospital.latitude != null && hospital.longitude != null && <a href={`https://www.google.com/maps?q=${hospital.latitude},${hospital.longitude}`} target="_blank" rel="noreferrer" className="mt-5 inline-flex text-sm font-semibold text-blue-700">View hospital location ↗</a>}
          </article>)}
        </div>
      </section>

      {selectedHospital && <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeBooking(); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="booking-title" className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6">
          <div className="flex items-start justify-between gap-3"><div><h2 id="booking-title" className="text-xl font-bold">Appointment details</h2><p className="mt-1 text-sm text-slate-600">{selectedHospital.company_name}</p><p className="text-sm font-semibold text-blue-700">{formatDate(selectedDate)}</p></div><button type="button" onClick={closeBooking} disabled={saving} className="rounded-lg px-3 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100">Close</button></div>
          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-sm"><div><p className="text-xs text-slate-500">Check-in starts</p><p className="font-semibold">{formatTime(selectedHospital.checkin_start_time)}</p></div><div><p className="text-xs text-slate-500">MR visit time</p><p className="font-semibold">{formatTime(selectedHospital.mr_visit_time)}</p></div></div>
          <form onSubmit={submitBooking} className="mt-5 space-y-4">
            <div><label htmlFor="mr-name" className="mb-1 block text-sm font-medium">MR name</label><input id="mr-name" required minLength={2} maxLength={120} value={mrName} onChange={(e) => setMrName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500" placeholder="Enter your full name" /></div>
            <div><label htmlFor="mr-phone" className="mb-1 block text-sm font-medium">Mobile number</label><input id="mr-phone" required type="tel" inputMode="tel" maxLength={14} pattern="(?:\+91[- ]?)?[6-9][0-9]{9}" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500" placeholder="10-digit mobile number" /></div>
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-semibold">Required GPS verification</p><p className="text-xs text-slate-500">Must be within 100 m of this hospital with GPS accuracy ≤100 m.</p></div><button type="button" onClick={requestLocation} disabled={gettingLocation} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold disabled:opacity-50">{gettingLocation ? "Locating…" : gps ? "Retry GPS" : "Get GPS location"}</button></div>
              {locationMessage && <p role="status" className={`mt-2 text-xs ${gps ? "text-emerald-700" : "text-amber-700"}`}>{locationMessage}</p>}
            </div>
            {bookingError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{bookingError}</p>}
            <button type="submit" disabled={saving || !gps || gettingLocation} className="w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Submitting appointment…" : "Confirm appointment"}</button>
            <p className="text-center text-xs text-slate-500">GPS is mandatory. Booking is accepted only within the hospital's 100 m radius.</p>
          </form>
        </section>
      </div>}
    </main>
  );
}
