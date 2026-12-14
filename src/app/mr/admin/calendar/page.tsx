"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Override = { override_date: string; is_available: boolean; start_time: string | null; end_time: string | null; note: string | null };
const inputClass = "w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400";

export default function MrCalendarPage() {
  const router = useRouter();
  const [items, setItems] = useState<Override[]>([]);
  const [date, setDate] = useState("");
  const [isAvailable, setIsAvailable] = useState(false);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/mr/admin/overrides", { cache: "no-store" });
      if (response.status === 401) { router.replace("/login"); return; }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load dates.");
      setItems(data.overrides || []);
    } catch (e) { setMessage(e instanceof Error ? e.message : "Unable to load dates."); }
    finally { setLoading(false); }
  }, [router]);

  useEffect(() => { void load(); }, [load]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setMessage("");
    try {
      const response = await fetch("/api/mr/admin/overrides", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date, isAvailable, startTime: isAvailable ? startTime : null, endTime: isAvailable ? endTime : null, note }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save date.");
      setItems((previous) => [...previous.filter((item) => item.override_date !== date), data.override].sort((a, b) => a.override_date.localeCompare(b.override_date)));
      setDate(""); setNote(""); setMessage("Date override saved.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Unable to save date."); }
    finally { setSaving(false); }
  };

  const remove = async (item: Override) => {
    const response = await fetch(`/api/mr/admin/overrides?date=${encodeURIComponent(item.override_date)}`, { method: "DELETE" });
    const data = await response.json();
    if (!response.ok) { setMessage(data.message || "Unable to remove override."); return; }
    setItems((previous) => previous.filter((entry) => entry.override_date !== item.override_date));
    setMessage("Override removed. The weekly schedule will apply again.");
  };

  return <main className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100 sm:px-8"><div className="mx-auto max-w-3xl space-y-6">
    <header className="flex items-center justify-between gap-3 border-b border-slate-800 pb-5"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">ACHATT HOSPITAL</p><h1 className="mt-2 text-2xl font-semibold">Special dates & holidays</h1><p className="mt-1 text-sm text-slate-400">Override your regular weekly appointment schedule for specific dates.</p></div><button onClick={() => router.push("/mr/admin")} className="rounded-lg border border-slate-700 px-3 py-2 text-sm">Back to settings</button></header>
    {message && <p role="status" className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3 text-sm text-cyan-100">{message}</p>}
    <form onSubmit={save} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <h2 className="font-semibold">Add date override</h2>
      <label className="block text-xs text-slate-400">Date<input required type="date" min={new Date().toLocaleDateString("en-CA")} className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isAvailable} onChange={(e) => setIsAvailable(e.target.checked)} /> Open for appointments (special hours)</label>
      {isAvailable && <div className="grid grid-cols-2 gap-3"><label className="text-xs text-slate-400">Opening time<input required type="time" className={inputClass} value={startTime} onChange={(e) => setStartTime(e.target.value)} /></label><label className="text-xs text-slate-400">Closing time<input required type="time" className={inputClass} value={endTime} onChange={(e) => setEndTime(e.target.value)} /></label></div>}
      <label className="block text-xs text-slate-400">Note (optional)<input maxLength={250} className={inputClass} placeholder="Holiday, event, special clinic hours…" value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <button disabled={saving || !date} className="rounded-xl bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 disabled:opacity-50">{saving ? "Saving…" : "Save date override"}</button>
    </form>
    <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-5"><h2 className="font-semibold">Upcoming overrides</h2>{loading ? <p className="text-sm text-slate-400">Loading…</p> : items.length === 0 ? <p className="text-sm text-slate-400">No special dates configured.</p> : items.map((item) => <article key={item.override_date} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3"><div><p className="font-medium">{new Date(item.override_date + "T12:00:00").toLocaleDateString("en-IN", { dateStyle: "medium" })}</p><p className="text-xs text-slate-400">{item.is_available ? `Open ${item.start_time?.slice(0,5)}–${item.end_time?.slice(0,5)}` : "Closed"}{item.note ? ` · ${item.note}` : ""}</p></div><button onClick={() => void remove(item)} className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300">Remove</button></article>)}</section>
  </div></main>;
}
