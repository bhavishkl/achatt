"use client";

import { useState } from "react";

const today = new Date().toISOString().slice(0, 10);

export default function MrMasterPage() {
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [dateToAdd, setDateToAdd] = useState(today);
  const [startTime, setStartTime] = useState("09:00");
  const [visitTime, setVisitTime] = useState("10:00");
  const [slotLimit, setSlotLimit] = useState("20");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [showPreviewNotice, setShowPreviewNotice] = useState(false);

  const addDate = () => {
    if (!dateToAdd || availableDates.includes(dateToAdd)) return;
    setAvailableDates((dates) => [...dates, dateToAdd].sort());
  };

  const removeDate = (date: string) => {
    setAvailableDates((dates) => dates.filter((item) => item !== date));
  };

  const formatDate = (date: string) =>
    new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  return (
    <main className="min-h-screen bg-neutral-950 px-4 py-6 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-blue-400">
              <span>Hospital settings</span><span className="text-neutral-700">/</span><span>MR appointments</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">MR Appointment Settings</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-400">
              Configure when medical representatives can visit your hospital and how many appointments are accepted.
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" /> Setup not saved
          </span>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-5">
            <section className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-5 sm:p-6">
              <div className="mb-5 flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-xl">📅</div>
                <div>
                  <h2 className="font-semibold">Available appointment dates</h2>
                  <p className="mt-1 text-sm text-neutral-400">Choose the dates on which your hospital will accept MR visits.</p>
                </div>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <label className="min-w-0 flex-1">
                  <span className="mb-2 block text-xs font-medium text-neutral-400">Select a date</span>
                  <input type="date" min={today} value={dateToAdd} onChange={(event) => setDateToAdd(event.target.value)}
                    className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-3 text-sm text-white outline-none focus:border-blue-500" />
                </label>
                <button type="button" onClick={addDate}
                  className="self-end rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-500">
                  + Add date
                </button>
              </div>
              <div className="mt-5 border-t border-neutral-800 pt-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-medium text-neutral-200">Selected dates</p>
                  <span className="rounded-full bg-neutral-800 px-2.5 py-1 text-xs text-neutral-300">{availableDates.length} selected</span>
                </div>
                {availableDates.length ? (
                  <div className="flex flex-wrap gap-2">
                    {availableDates.map((date) => (
                      <span key={date} className="inline-flex items-center gap-2 rounded-xl border border-blue-500/20 bg-blue-500/10 px-3 py-2 text-sm text-blue-100">
                        {formatDate(date)}
                        <button type="button" onClick={() => removeDate(date)} aria-label={`Remove ${date}`}
                          className="rounded-md px-1 text-blue-300 hover:bg-blue-500/20 hover:text-white">×</button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-neutral-700 px-4 py-6 text-center">
                    <p className="text-sm text-neutral-400">No dates added yet</p>
                    <p className="mt-1 text-xs text-neutral-600">Add one or more dates to open appointment booking.</p>
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-5 sm:p-6">
              <div className="mb-5 flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-xl">🕘</div>
                <div>
                  <h2 className="font-semibold">Appointment timing & capacity</h2>
                  <p className="mt-1 text-sm text-neutral-400">Set the appointment check-in time, MR visit time and maximum number of appointments.</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label>
                  <span className="mb-2 block text-sm font-medium text-neutral-300">Appointment start time</span>
                  <input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)}
                    className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-3 text-sm text-white outline-none focus:border-blue-500" />
                  <span className="mt-2 block text-xs text-neutral-500">First available appointment of the day.</span>
                </label>
                <label>
                  <span className="mb-2 block text-sm font-medium text-neutral-300">MR visit time</span>
                  <input type="time" value={visitTime} onChange={(event) => setVisitTime(event.target.value)}
                    className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-3 text-sm text-white outline-none focus:border-blue-500" />
                  <span className="mt-2 block text-xs text-neutral-500">Time at which the medical representative should visit the hospital.</span>
                </label>
                <label>
                  <span className="mb-2 block text-sm font-medium text-neutral-300">Maximum slots per day</span>
                  <input type="number" min="1" max="500" value={slotLimit} onChange={(event) => setSlotLimit(event.target.value)}
                    className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-3 text-sm text-white outline-none focus:border-blue-500" />
                  <span className="mt-2 block text-xs text-neutral-500">Total MR appointments allowed each selected date.</span>
                </label>
              </div>
            </section>

            <section className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-5 sm:p-6">
              <div className="mb-5 flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-xl">📍</div>
                <div>
                  <h2 className="font-semibold">Hospital location</h2>
                  <p className="mt-1 text-sm text-neutral-400">Coordinates help representatives identify the correct hospital location.</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label>
                  <span className="mb-2 block text-sm font-medium text-neutral-300">Latitude</span>
                  <input type="number" step="any" min="-90" max="90" placeholder="e.g. 17.3297" value={latitude} onChange={(event) => setLatitude(event.target.value)}
                    className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-3 text-sm text-white outline-none placeholder:text-neutral-600 focus:border-blue-500" />
                </label>
                <label>
                  <span className="mb-2 block text-sm font-medium text-neutral-300">Longitude</span>
                  <input type="number" step="any" min="-180" max="180" placeholder="e.g. 76.8343" value={longitude} onChange={(event) => setLongitude(event.target.value)}
                    className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-3 text-sm text-white outline-none placeholder:text-neutral-600 focus:border-blue-500" />
                </label>
              </div>
              <p className="mt-3 text-xs text-neutral-500">Enter decimal coordinates. You can copy them from a location pin in Google Maps.</p>
            </section>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-neutral-500">UI preview only. Settings are not connected to the database yet.</p>
              <button type="button" onClick={() => setShowPreviewNotice(true)}
                className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-950/30 transition hover:bg-blue-500">
                Save settings
              </button>
            </div>
            {showPreviewNotice && (
              <div role="status" className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                This page is UI-only right now. Saving will be connected in a later phase.
                <button type="button" onClick={() => setShowPreviewNotice(false)} className="ml-3 underline underline-offset-2">Dismiss</button>
              </div>
            )}
          </div>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-5">
              <h2 className="text-sm font-semibold text-neutral-200">Booking preview</h2>
              <p className="mt-1 text-xs text-neutral-500">How your appointment setup currently looks.</p>
              <div className="mt-5 space-y-4">
                <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                  <span className="text-sm text-neutral-400">Available dates</span>
                  <span className="text-sm font-semibold tabular-nums">{availableDates.length}</span>
                </div>
                <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                  <span className="text-sm text-neutral-400">Start time</span>
                  <span className="text-sm font-semibold tabular-nums">{startTime || "—"}</span>
                </div>
                <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                  <span className="text-sm text-neutral-400">MR visit time</span>
                  <span className="text-sm font-semibold tabular-nums">{visitTime || "—"}</span>
                </div>
                <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                  <span className="text-sm text-neutral-400">Daily slot limit</span>
                  <span className="text-sm font-semibold tabular-nums">{slotLimit || "—"}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-neutral-400">Location set</span>
                  <span className={`text-xs font-semibold ${latitude && longitude ? "text-emerald-400" : "text-neutral-500"}`}>{latitude && longitude ? "Coordinates added" : "Not added"}</span>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-blue-500/20 bg-blue-500/5 p-5">
              <p className="text-sm font-semibold text-blue-200">Before going live</p>
              <ul className="mt-3 space-y-2 text-xs leading-5 text-neutral-400">
                <li>• Add the dates when MR visits are permitted.</li>
                <li>• Set a daily slot limit to control footfall.</li>
                <li>• Add accurate hospital coordinates for navigation.</li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
