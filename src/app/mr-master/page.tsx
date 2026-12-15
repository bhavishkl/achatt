"use client";

import { useEffect, useState } from "react";
import { useAppStore } from "@/lib/store";

type AppointmentEntry = { id: string; mr_name: string; phone: string; appointment_date: string; checkin_start_time: string; mr_visit_time: string; latitude: number | null; longitude: number | null; location_accuracy_m: number | null; status: string; created_at: string; };

type Settings = {
  companyId: string;
  companyName: string;
  availableDates: string[];
  checkinStartTime: string;
  mrVisitTime: string;
  dailySlotLimit: string;
  latitude: string;
  longitude: string;
};

const today = new Date().toISOString().slice(0, 10);
const emptySettings: Settings = {
  companyId: "", companyName: "", availableDates: [], checkinStartTime: "09:00",
  mrVisitTime: "10:00", dailySlotLimit: "20", latitude: "", longitude: "",
};

const inputCls = "w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-3 text-sm text-white outline-none focus:border-blue-500";
const labelCls = "mb-2 block text-sm font-medium text-neutral-300";

export default function MrMasterPage() {
  const companyId = useAppStore((state) => state.companyId);
  const [userId, setUserId] = useState("");
  const [settings, setSettings] = useState<Settings>(emptySettings);
  const [dateToAdd, setDateToAdd] = useState(today);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [appointments, setAppointments] = useState<AppointmentEntry[]>([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [appointmentsError, setAppointmentsError] = useState("");
  const [deletingAppointment, setDeletingAppointment] = useState("");

  useEffect(() => {
    setUserId(sessionStorage.getItem("userId") ?? localStorage.getItem("userId") ?? "");
  }, []);

  useEffect(() => {
    if (!companyId || !userId) return;
    let cancelled = false;
    setLoading(true);
    fetch(`/api/mr-master?companyId=${encodeURIComponent(companyId)}&userId=${encodeURIComponent(userId)}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not load MR settings.");
        if (!cancelled) setSettings({ ...emptySettings, ...data, companyId, dailySlotLimit: String(data.dailySlotLimit ?? 20), latitude: data.latitude ?? "", longitude: data.longitude ?? "" });
      })
      .catch((error) => { if (!cancelled) setMessage(error.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [companyId, userId]);

  useEffect(() => {
    if (!companyId || !userId) return;
    let cancelled = false;
    setAppointmentsLoading(true);
    fetch(`/api/mr-master/appointments?companyId=${encodeURIComponent(companyId)}&userId=${encodeURIComponent(userId)}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not load appointment entries.");
        if (!cancelled) setAppointments(Array.isArray(data.appointments) ? data.appointments : []);
      })
      .catch((error) => { if (!cancelled) setAppointmentsError(error.message || "Could not load appointment entries."); })
      .finally(() => { if (!cancelled) setAppointmentsLoading(false); });
    return () => { cancelled = true; };
  }, [companyId, userId]);

  const update = (key: keyof Settings, value: string | string[]) =>
    setSettings((current) => ({ ...current, [key]: value }));

  const addDate = () => {
    if (!dateToAdd || dateToAdd < today || settings.availableDates.includes(dateToAdd)) return;
    update("availableDates", [...settings.availableDates, dateToAdd].sort());
  };

  const save = async () => {
    if (!companyId || !userId) { setMessage("Company or user session is missing. Sign in again."); return; }
    const limit = Number(settings.dailySlotLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 500) { setMessage("Daily slot limit must be between 1 and 500."); return; }
    if ((settings.latitude && (Number(settings.latitude) < -90 || Number(settings.latitude) > 90)) ||
        (settings.longitude && (Number(settings.longitude) < -180 || Number(settings.longitude) > 180))) {
      setMessage("Enter valid latitude and longitude coordinates."); return;
    }
    setSaving(true); setMessage("");
    try {
      const response = await fetch("/api/mr-master", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...settings, companyId, userId, dailySlotLimit: limit }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save MR settings.");
      setMessage("MR settings saved successfully.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save MR settings.");
    } finally { setSaving(false); }
  };

  const deleteAppointment = async (appointmentId: string) => {
    if (!window.confirm("Permanently delete this appointment entry? This cannot be undone.")) return;
    setDeletingAppointment(appointmentId); setAppointmentsError("");
    try {
      const response = await fetch("/api/mr-master/appointments", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId, userId, appointmentId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not delete appointment.");
      setAppointments((current) => current.filter((entry) => entry.id !== appointmentId));
    } catch (error) { setAppointmentsError(error instanceof Error ? error.message : "Could not delete appointment."); }
    finally { setDeletingAppointment(""); }
  };

  const formatDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

  if (loading || !companyId || !userId) {
    return <main className="min-h-screen bg-neutral-950 p-8 text-neutral-300">{loading ? "Loading MR settings..." : "Loading company profile..."}</main>;
  }

  return (
    <main className="min-h-screen bg-neutral-950 px-4 py-6 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-7">
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.2em] text-blue-400">Hospital settings / MR appointments</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">MR Master</h1>
          <p className="mt-2 text-sm text-neutral-400">{settings.companyName || "Company settings"}</p>
        </div>

        <div className="space-y-5">
          <section className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-5 sm:p-6">
            <h2 className="mb-5 font-semibold">Available appointment dates</h2>
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className="min-w-0 flex-1">
                <span className={labelCls}>Select a date</span>
                <input type="date" min={today} value={dateToAdd} onChange={(e) => setDateToAdd(e.target.value)} className={inputCls} />
              </label>
              <button type="button" onClick={addDate} className="self-end rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold hover:bg-blue-500">+ Add date</button>
            </div>
            <div className="mt-5 border-t border-neutral-800 pt-4">
              <p className="mb-3 text-sm font-medium text-neutral-200">{settings.availableDates.length} selected</p>
              {settings.availableDates.length ? <div className="flex flex-wrap gap-2">
                {settings.availableDates.map((date) => <span key={date} className="inline-flex items-center gap-2 rounded-xl border border-blue-500/20 bg-blue-500/10 px-3 py-2 text-sm text-blue-100">
                  {formatDate(date)}
                  <button type="button" onClick={() => update("availableDates", settings.availableDates.filter((item) => item !== date))} aria-label={`Remove ${date}`} className="px-1 text-blue-300 hover:text-white">×</button>
                </span>)}
              </div> : <p className="rounded-xl border border-dashed border-neutral-700 px-4 py-6 text-center text-sm text-neutral-400">No dates added yet</p>}
            </div>
          </section>

          <section className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-5 sm:p-6">
            <h2 className="mb-5 font-semibold">Appointment timing & capacity</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <label><span className={labelCls}>Appointment check-in start time</span><input type="time" value={settings.checkinStartTime} onChange={(e) => update("checkinStartTime", e.target.value)} className={inputCls} /></label>
              <label><span className={labelCls}>MR visit time</span><input type="time" value={settings.mrVisitTime} onChange={(e) => update("mrVisitTime", e.target.value)} className={inputCls} /></label>
              <label><span className={labelCls}>Maximum slots per day</span><input type="number" min="1" max="500" value={settings.dailySlotLimit} onChange={(e) => update("dailySlotLimit", e.target.value)} className={inputCls} /></label>
            </div>
          </section>

          <section className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-5 sm:p-6">
            <h2 className="mb-5 font-semibold">Hospital location</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label><span className={labelCls}>Latitude</span><input type="number" step="any" min="-90" max="90" placeholder="17.3297" value={settings.latitude} onChange={(e) => update("latitude", e.target.value)} className={inputCls} /></label>
              <label><span className={labelCls}>Longitude</span><input type="number" step="any" min="-180" max="180" placeholder="76.8343" value={settings.longitude} onChange={(e) => update("longitude", e.target.value)} className={inputCls} /></label>
            </div>
          </section>

          <section className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="font-semibold">MR appointment entries</h2><p className="mt-1 text-sm text-neutral-400">All submitted bookings grouped by appointment date.</p></div>
              <button type="button" onClick={() => {
                setAppointmentsLoading(true); setAppointmentsError("");
                fetch(`/api/mr-master/appointments?companyId=${encodeURIComponent(companyId)}&userId=${encodeURIComponent(userId)}`, { cache: "no-store" })
                  .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.message || "Refresh failed."); setAppointments(data.appointments ?? []); })
                  .catch((error) => setAppointmentsError(error.message))
                  .finally(() => setAppointmentsLoading(false));
              }} disabled={appointmentsLoading} className="rounded-xl border border-neutral-700 px-4 py-2 text-sm font-semibold hover:bg-neutral-800 disabled:opacity-50">{appointmentsLoading ? "Refreshing…" : "Refresh entries"}</button>
            </div>
            {appointmentsError && <p role="alert" className="mb-3 rounded-lg bg-red-950/50 p-3 text-sm text-red-300">{appointmentsError}</p>}
            {appointmentsLoading && appointments.length === 0 ? <p className="text-sm text-neutral-400">Loading appointment entries…</p> :
              appointments.length === 0 ? <p className="rounded-xl border border-dashed border-neutral-700 px-4 py-7 text-center text-sm text-neutral-400">No appointment entries yet.</p> :
              settings.availableDates.concat(appointments.map((entry) => entry.appointment_date.slice(0, 10))).filter((date, index, all) => all.indexOf(date) === index).sort().map((date) => {
                const entries = appointments.filter((entry) => entry.appointment_date.slice(0, 10) === date);
                return <div key={date} className="mb-4 overflow-hidden rounded-xl border border-neutral-800 last:mb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-neutral-800/70 px-4 py-3">
                    <p className="font-semibold">{formatDate(date)}</p>
                    <span className="text-xs text-neutral-300">{entries.length} booking{entries.length === 1 ? "" : "s"} / {settings.dailySlotLimit} daily slots</span>
                  </div>
                  {entries.length ? <div className="divide-y divide-neutral-800">{entries.map((entry) => <div key={entry.id} className="grid gap-2 px-4 py-4 sm:grid-cols-2">
                    <div><p className="font-semibold">{entry.mr_name}</p><p className="mt-1 text-sm text-neutral-400">{entry.phone}</p><p className="mt-1 text-xs text-neutral-500">ID: {entry.id.slice(0, 8).toUpperCase()}</p></div>
                    <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end"><div className="sm:text-right"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${entry.status === "confirmed" ? "bg-emerald-500/10 text-emerald-300" : entry.status === "cancelled" ? "bg-red-500/10 text-red-300" : "bg-amber-500/10 text-amber-300"}`}>{entry.status}</span><p className="mt-2 text-xs text-neutral-400">Check-in {entry.checkin_start_time?.slice(0, 5)} · Visit {entry.mr_visit_time?.slice(0, 5)}</p><p className="mt-1 text-xs text-neutral-500">GPS ±{entry.location_accuracy_m == null ? "—" : Math.round(entry.location_accuracy_m) + " m"}</p></div><button type="button" onClick={() => void deleteAppointment(entry.id)} disabled={deletingAppointment === entry.id} className="rounded-lg border border-red-900/70 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-950/50 disabled:opacity-50">{deletingAppointment === entry.id ? "Deleting…" : "Delete entry"}</button></div>
                  </div>)}</div> : <p className="px-4 py-4 text-sm text-neutral-500">No bookings for this date.</p>}
                </div>;
              })}
          </section>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p role="status" className={`text-sm ${message.includes("successfully") ? "text-emerald-400" : "text-amber-300"}`}>{message}</p>
            <button type="button" onClick={save} disabled={saving} className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60">{saving ? "Saving..." : "Save settings"}</button>
          </div>
        </div>
      </div>
    </main>
  );
}
