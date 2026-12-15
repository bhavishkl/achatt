"use client";

import { useEffect, useState } from "react";

type Hospital = {
  company_id: string;
  company_name: string;
  available_dates: string[];
  checkin_start_time: string | null;
  mr_visit_time: string | null;
  daily_slot_limit: number;
  latitude: number | null;
  longitude: number | null;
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

  const loadHospitals = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/mr-appointment/hospitals", {
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Unable to fetch hospital appointments.");
      }
      setHospitals(Array.isArray(result.hospitals) ? result.hospitals : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to fetch hospitals.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHospitals();
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <p className="text-sm font-bold tracking-tight">Hospital Visits</p>
            <p className="text-xs text-slate-500">MR appointment availability</p>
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
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Hospitals and appointment details</h1>
          <p className="mt-2 text-sm text-slate-600">
            Hospital availability and visit timings are fetched from the live MR master records.
          </p>
        </div>

        {loading && hospitals.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            Loading hospitals…
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <p>{error}</p>
            <button type="button" onClick={() => void loadHospitals()} className="mt-2 font-semibold underline">
              Try again
            </button>
          </div>
        )}

        {!loading && !error && hospitals.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <h2 className="font-semibold">No hospitals available</h2>
            <p className="mt-1 text-sm text-slate-500">
              No hospital has published MR appointment settings yet.
            </p>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {hospitals.map((hospital) => (
            <article key={hospital.company_id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">{hospital.company_name}</h2>
                  <p className="mt-1 text-xs text-slate-500">Hospital MR schedule</p>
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
                <h3 className="text-sm font-semibold">Available dates</h3>
                {hospital.available_dates.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {hospital.available_dates.map((date) => (
                      <span key={date} className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                        {formatDate(date)}
                      </span>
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
    </main>
  );
}
