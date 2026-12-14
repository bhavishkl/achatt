"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Day = { weekday: number; isAvailable: boolean; startTime: string; endTime: string };
type Representative = { id: string; full_name: string; phone_e164: string; email: string | null; organization: string | null; is_active: boolean; approval_status: "pending" | "approved" | "blocked"; created_at: string };
type Settings = { enabled: boolean; slot_duration_minutes: number; capacity_per_slot: number; appointment_start_time: string; appointment_end_time: string; checkin_early_minutes: number; checkin_late_minutes: number; hospital_latitude: number | null; hospital_longitude: number | null; geofence_radius_meters: number };
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const defaultDays: Day[] = DAY_NAMES.map((_, weekday) => ({ weekday, isAvailable: weekday > 0 && weekday < 6, startTime: "09:00", endTime: "17:00" }));
const inputClass = "w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400";

export default function MrAdminPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [settings, setSettings] = useState({
    enabled: false, slotDurationMinutes: 15, capacityPerSlot: 1, appointmentStartTime: "09:00", appointmentEndTime: "17:00",
    checkinEarlyMinutes: 30, checkinLateMinutes: 15, hospitalLatitude: "", hospitalLongitude: "", geofenceRadiusMeters: 150,
  });
  const [days, setDays] = useState<Day[]>(defaultDays);
  const [representatives, setRepresentatives] = useState<Representative[]>([]);
  const [newMr, setNewMr] = useState({ fullName: "", phone: "", email: "", organization: "" });
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/mr/admin", { cache: "no-store" });
      if (response.status === 401) { router.replace("/login"); return; }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load MR settings.");
      if (data.settings) {
        const s = data.settings as Settings;
        setSettings({
          enabled: s.enabled, slotDurationMinutes: s.slot_duration_minutes, capacityPerSlot: s.capacity_per_slot,
          appointmentStartTime: s.appointment_start_time?.slice(0, 5) || "09:00", appointmentEndTime: s.appointment_end_time?.slice(0, 5) || "17:00",
          checkinEarlyMinutes: s.checkin_early_minutes, checkinLateMinutes: s.checkin_late_minutes,
          hospitalLatitude: s.hospital_latitude == null ? "" : String(s.hospital_latitude),
          hospitalLongitude: s.hospital_longitude == null ? "" : String(s.hospital_longitude), geofenceRadiusMeters: s.geofence_radius_meters,
        });
      }
      if (Array.isArray(data.weeklyAvailability) && data.weeklyAvailability.length) {
        setDays(defaultDays.map((d) => {
          const saved = data.weeklyAvailability.find((x: any) => x.weekday === d.weekday);
          return saved ? { weekday: d.weekday, isAvailable: saved.is_available, startTime: saved.start_time.slice(0, 5), endTime: saved.end_time.slice(0, 5) } : d;
        }));
      }
      setRepresentatives(data.representatives || []);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load settings."); }
    finally { setLoading(false); }
  }, [router]);

  useEffect(() => { void load(); }, [load]);

  const saveSettings = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/mr/admin", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...settings, weeklyAvailability: days }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save settings.");
      setNotice("Appointment settings saved.");
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to save settings."); }
    finally { setSaving(false); }
  };

  const addRepresentative = async (event: React.FormEvent) => {
    event.preventDefault(); setAdding(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/mr/admin/representatives", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newMr) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to add representative.");
      setRepresentatives((prev) => [data.representative, ...prev]);
      setNewMr({ fullName: "", phone: "", email: "", organization: "" });
      setNotice("Representative added as pending. Approve them after verifying their details.");
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to add representative."); }
    finally { setAdding(false); }
  };

  const updateRepresentative = async (mr: Representative, changes: { approvalStatus?: string; isActive?: boolean }) => {
    setError(""); setNotice("");
    try {
      const response = await fetch("/api/mr/admin/representatives", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: mr.id, ...changes }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to update representative.");
      setRepresentatives((prev) => prev.map((item) => item.id === mr.id ? data.representative : item));
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to update representative."); }
  };

  if (loading) return <main className="min-h-screen bg-slate-950 p-6 text-slate-300">Loading MR administration…</main>;

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-7">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-5">
          <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">ACHATT HOSPITAL</p><h1 className="mt-2 text-2xl font-semibold">MR appointments setup</h1><p className="mt-1 text-sm text-slate-400">Manage approved representatives and appointment availability.</p></div>
          <div className="flex gap-2"><button onClick={() => router.push("/mr/admin/calendar")} className="rounded-lg border border-cyan-400/40 px-3 py-2 text-sm text-cyan-200">Special dates</button><button onClick={() => router.push("/")} className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300">Hospital dashboard</button></div>
        </header>
        {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">{notice}</p>}

        <form onSubmit={saveSettings} className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-7">
          <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Appointment availability</h2><p className="text-sm text-slate-400">These rules determine which slots MRs can book.</p></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.enabled} onChange={(e) => setSettings((s) => ({ ...s, enabled: e.target.checked }))} /> Enable bookings</label></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-xs text-slate-400">Default start time<input className={inputClass} type="time" value={settings.appointmentStartTime} onChange={(e) => setSettings((s) => ({ ...s, appointmentStartTime: e.target.value }))} /></label>
            <label className="text-xs text-slate-400">Default end time<input className={inputClass} type="time" value={settings.appointmentEndTime} onChange={(e) => setSettings((s) => ({ ...s, appointmentEndTime: e.target.value }))} /></label>
            <label className="text-xs text-slate-400">Slot duration (minutes)<input className={inputClass} type="number" min="5" max="240" value={settings.slotDurationMinutes} onChange={(e) => setSettings((s) => ({ ...s, slotDurationMinutes: Number(e.target.value) }))} /></label>
            <label className="text-xs text-slate-400">Capacity per slot<input className={inputClass} type="number" min="1" max="500" value={settings.capacityPerSlot} onChange={(e) => setSettings((s) => ({ ...s, capacityPerSlot: Number(e.target.value) }))} /></label>
            <label className="text-xs text-slate-400">Check-in opens before (minutes)<input className={inputClass} type="number" min="0" max="1440" value={settings.checkinEarlyMinutes} onChange={(e) => setSettings((s) => ({ ...s, checkinEarlyMinutes: Number(e.target.value) }))} /></label>
            <label className="text-xs text-slate-400">Check-in grace after (minutes)<input className={inputClass} type="number" min="0" max="1440" value={settings.checkinLateMinutes} onChange={(e) => setSettings((s) => ({ ...s, checkinLateMinutes: Number(e.target.value) }))} /></label>
          </div>
          <section className="space-y-3"><h3 className="font-medium">Weekly schedule</h3>{days.map((day) => <div key={day.weekday} className="grid grid-cols-[1fr_auto_1fr_1fr] items-center gap-2 border-b border-slate-800 pb-3"><label className="text-sm">{DAY_NAMES[day.weekday]}</label><input aria-label={DAY_NAMES[day.weekday] + " available"} type="checkbox" checked={day.isAvailable} onChange={(e) => setDays((prev) => prev.map((d) => d.weekday === day.weekday ? { ...d, isAvailable: e.target.checked } : d))} /><input aria-label={DAY_NAMES[day.weekday] + " start"} className={inputClass} type="time" disabled={!day.isAvailable} value={day.startTime} onChange={(e) => setDays((prev) => prev.map((d) => d.weekday === day.weekday ? { ...d, startTime: e.target.value } : d))} /><input aria-label={DAY_NAMES[day.weekday] + " end"} className={inputClass} type="time" disabled={!day.isAvailable} value={day.endTime} onChange={(e) => setDays((prev) => prev.map((d) => d.weekday === day.weekday ? { ...d, endTime: e.target.value } : d))} /></div>)}</section>
          <section className="space-y-3"><h3 className="font-medium">Hospital location for GPS check-in</h3><p className="text-xs text-slate-400">Coordinates are optional for now. GPS check-in must remain disabled until coordinates are configured.</p><div className="grid gap-4 sm:grid-cols-3"><label className="text-xs text-slate-400">Latitude<input className={inputClass} type="number" step="any" value={settings.hospitalLatitude} onChange={(e) => setSettings((s) => ({ ...s, hospitalLatitude: e.target.value }))} /></label><label className="text-xs text-slate-400">Longitude<input className={inputClass} type="number" step="any" value={settings.hospitalLongitude} onChange={(e) => setSettings((s) => ({ ...s, hospitalLongitude: e.target.value }))} /></label><label className="text-xs text-slate-400">Allowed radius (metres)<input className={inputClass} type="number" min="20" max="5000" value={settings.geofenceRadiusMeters} onChange={(e) => setSettings((s) => ({ ...s, geofenceRadiusMeters: Number(e.target.value) }))} /></label></div></section>
          <div className="flex justify-end"><button disabled={saving} className="rounded-xl bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 disabled:opacity-50">{saving ? "Saving…" : "Save appointment settings"}</button></div>
        </form>

        <section className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-7">
          <div><h2 className="text-lg font-semibold">Medical representatives</h2><p className="text-sm text-slate-400">Add known representatives. New entries start as pending and cannot book until approved.</p></div>
          <form onSubmit={addRepresentative} className="grid gap-3 sm:grid-cols-2">
            <input required minLength={2} maxLength={120} className={inputClass} placeholder="Full name" value={newMr.fullName} onChange={(e) => setNewMr((s) => ({ ...s, fullName: e.target.value }))} />
            <input required inputMode="numeric" maxLength={10} className={inputClass} placeholder="10-digit mobile number" value={newMr.phone} onChange={(e) => setNewMr((s) => ({ ...s, phone: e.target.value.replace(/\D/g, "").slice(0, 10) }))} />
            <input type="email" className={inputClass} placeholder="Email (optional)" value={newMr.email} onChange={(e) => setNewMr((s) => ({ ...s, email: e.target.value }))} />
            <input className={inputClass} placeholder="Company / organization (optional)" value={newMr.organization} onChange={(e) => setNewMr((s) => ({ ...s, organization: e.target.value }))} />
            <button disabled={adding} className="rounded-xl bg-cyan-300 px-4 py-3 text-sm font-semibold text-slate-950 disabled:opacity-50 sm:col-span-2">{adding ? "Adding…" : "Add representative"}</button>
          </form>
          <div className="space-y-3">{representatives.length === 0 ? <p className="rounded-xl border border-dashed border-slate-700 p-5 text-sm text-slate-400">No representatives registered yet.</p> : representatives.map((mr) => <article key={mr.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4"><div><p className="font-medium">{mr.full_name}</p><p className="text-xs text-slate-400">{mr.phone_e164} · {mr.organization || "Organization not set"}</p><p className="mt-1 text-xs text-slate-500">{mr.email || "No email"} · {mr.approval_status}</p></div><div className="flex flex-wrap gap-2">{mr.approval_status !== "approved" && <button onClick={() => void updateRepresentative(mr, { approvalStatus: "approved", isActive: true })} className="rounded-lg bg-emerald-500/15 px-3 py-2 text-xs text-emerald-300">Approve</button>}{mr.approval_status !== "blocked" && <button onClick={() => void updateRepresentative(mr, { approvalStatus: "blocked" })} className="rounded-lg bg-amber-500/15 px-3 py-2 text-xs text-amber-200">Block</button>}<button onClick={() => void updateRepresentative(mr, { isActive: !mr.is_active })} className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300">{mr.is_active ? "Deactivate" : "Activate"}</button></div></article>)}</div>
        </section>
        <p className="text-xs leading-5 text-slate-500">Admin access currently follows the hospital app's signed-in company account. The existing user schema has no role/permission column, so all users attached to the same company can manage this page until a role system is introduced.</p>
      </div>
    </main>
  );
}
