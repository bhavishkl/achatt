"use client";

import { useState } from "react";

const STORAGE_KEY = "mr_appointments";

interface MRCheckIn {
  id: string;
  name: string;
  company: string;
  phone: string;
  date: string; // YYYY-MM-DD
  day: string;
  checkedInAt: string; // ISO timestamp
}

interface StoredState {
  checkins: MRCheckIn[];
  form: { name: string; company: string; phone: string };
}

const todayDate = () => new Date().toISOString().split("T")[0];
const todayDay = () => new Date().toLocaleDateString("en-IN", { weekday: "long" });

const loadStored = (): StoredState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { checkins: [], form: { name: "", company: "", phone: "" } };
    }
    const parsed = JSON.parse(raw) as MRCheckIn[];
    const form = { name: "", company: "", phone: "" };
    const last = parsed[parsed.length - 1];
    if (last) {
      form.name = last.name;
      form.company = last.company;
      form.phone = last.phone;
    }
    return { checkins: parsed, form };
  } catch {
    return { checkins: [], form: { name: "", company: "", phone: "" } };
  }
};

export default function MRAppointmentPage() {
  const [form, setForm] = useState<{ name: string; company: string; phone: string }>(
    () => loadStored().form
  );
  const [checkins, setCheckins] = useState<MRCheckIn[]>(() => loadStored().checkins);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const date = todayDate();
  const day = todayDay();

  const handleChange =
    (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setForm((prev) => ({ ...prev, [key]: e.target.value }));
    };

  const handleCheckIn = () => {
    setMessage("");
    setError("");

    if (!form.name.trim()) {
      setError("MR name is required.");
      return;
    }
    if (!form.company.trim()) {
      setError("Company is required.");
      return;
    }
    if (!form.phone.trim()) {
      setError("Phone number is required.");
      return;
    }

    const entry: MRCheckIn = {
      id: crypto.randomUUID(),
      name: form.name.trim(),
      company: form.company.trim(),
      phone: form.phone.trim(),
      date,
      day,
      checkedInAt: new Date().toISOString(),
    };

    const next = [...checkins, entry];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setCheckins(next);
      setMessage(
        `Checked in for ${entry.name} on ${date} (${day}). Saved to local storage.`
      );
    } catch {
      setError("Failed to save check-in to local storage.");
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-xl bg-blue-600/10 px-3 py-1.5 border border-blue-600/30 text-xs font-semibold text-blue-400 tracking-wide uppercase">
          MR Appointment
        </div>
        <h1 className="mt-2 text-2xl font-bold text-white">MR Check-in</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Enter your details and check in. Your information is saved in local
          storage so you can check in quickly from next time.
        </p>
      </div>

      {/* Alerts */}
      {error && (
        <div className="mb-6 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}
      {message && (
        <div className="mb-6 rounded-lg border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-sm text-blue-300">
          {message}
        </div>
      )}

      {/* Check-in form */}
      <div className="rounded-xl border border-neutral-800 bg-neutral-900 p-6 sm:p-8 shadow-xl">
        <h2 className="mb-4 text-sm font-semibold text-neutral-300 uppercase tracking-wider">
          Check-in details
        </h2>

        <div className="space-y-3">
          <div>
            <label className="block mb-1.5 text-xs font-medium text-neutral-400">
              MR name <span className="text-red-500">*</span>
            </label>
            <input
              name="name"
              value={form.name}
              onChange={handleChange("name")}
              placeholder="e.g. John Smith"
              className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs font-medium text-neutral-400 uppercase tracking-wider">
                Date
              </p>
              <p className="text-white font-mono">{date}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-neutral-400 uppercase tracking-wider">
                Day
              </p>
              <p className="text-white font-mono">{day}</p>
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-800">
            <button
              onClick={handleCheckIn}
              className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              Check In
            </button>
          </div>
        </div>
      </div>

      {/* Check-in history */}
      {checkins.length > 0 && (
        <div className="mt-6 rounded-xl border border-neutral-800 bg-neutral-900 p-6 sm:p-8 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-neutral-300 uppercase tracking-wider">
              Check-in history
            </h2>
            <button
              onClick={() => {
                if (
                  window.confirm("Clear all saved check-ins from local storage?")
                ) {
                  localStorage.removeItem(STORAGE_KEY);
                  setCheckins([]);
                  setMessage("Check-in history cleared.");
                }
              }}
              className="text-xs font-medium text-red-400 hover:text-red-300 underline"
            >
              Clear all
            </button>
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
                    Time
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800">
                {[...checkins].reverse().map((c) => (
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
                      {new Date(c.checkedInAt).toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: false,
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="mt-6 text-xs text-neutral-500">
        This data is stored only in local storage and is not sent to a server.
      </p>
    </div>
  );
}
