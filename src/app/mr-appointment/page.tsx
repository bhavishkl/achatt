"use client";

import { useMemo, useState } from "react";

type Hospital = {
  id: string;
  name: string;
  address: string;
  city: string;
  startTime: string;
  endTime: string;
  slotDuration: number;
  dailyLimit: number;
  bookedSlots: number;
  latitude: number;
  longitude: number;
  availableDates: string[];
  departments: string[];
};

const makeDate = (daysAhead: number) => {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return date.toISOString().slice(0, 10);
};

// Sample directory data for the UI preview. Replace with the public hospital directory API later.
const HOSPITALS: Hospital[] = [
  {
    id: "city-care",
    name: "City Care Multispeciality Hospital",
    address: "Station Road, Kalaburagi",
    city: "Kalaburagi",
    startTime: "09:00",
    endTime: "13:00",
    slotDuration: 15,
    dailyLimit: 16,
    bookedSlots: 5,
    latitude: 17.3297,
    longitude: 76.8343,
    availableDates: [makeDate(1), makeDate(2), makeDate(4), makeDate(5)],
    departments: ["General Medicine", "Cardiology", "Orthopaedics", "Paediatrics"],
  },
  {
    id: "northside",
    name: "Northside Multispeciality Hospital",
    address: "Sedam Road, Kalaburagi",
    city: "Kalaburagi",
    startTime: "10:00",
    endTime: "14:00",
    slotDuration: 20,
    dailyLimit: 12,
    bookedSlots: 3,
    latitude: 17.3412,
    longitude: 76.851,
    availableDates: [makeDate(1), makeDate(3), makeDate(4), makeDate(6)],
    departments: ["General Medicine", "Dermatology", "Gynaecology"],
  },
];

const formatDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

const formatTime = (value: string) => {
  const [hour, minute] = value.split(":").map(Number);
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${String(minute).padStart(2, "0")} ${suffix}`;
};

const buildSlots = (hospital: Hospital) => {
  const [startHour, startMinute] = hospital.startTime.split(":").map(Number);
  const [endHour, endMinute] = hospital.endTime.split(":").map(Number);
  const start = startHour * 60 + startMinute;
  const end = endHour * 60 + endMinute;
  const slots: string[] = [];
  for (let time = start; time + hospital.slotDuration <= end; time += hospital.slotDuration) {
    slots.push(`${String(Math.floor(time / 60)).padStart(2, "0")}:${String(time % 60).padStart(2, "0")}`);
  }
  return slots;
};

export default function MrAppointmentPage() {
  const [hospitalId, setHospitalId] = useState(HOSPITALS[0].id);
  const [selectedDate, setSelectedDate] = useState(HOSPITALS[0].availableDates[0]);
  const [selectedTime, setSelectedTime] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [organisation, setOrganisation] = useState("");
  const [speciality, setSpeciality] = useState("");
  const [purpose, setPurpose] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const hospital = HOSPITALS.find((item) => item.id === hospitalId) ?? HOSPITALS[0];
  const slots = useMemo(() => buildSlots(hospital), [hospital]);
  const remaining = Math.max(0, hospital.dailyLimit - hospital.bookedSlots);
  const availableSlots = slots.slice(0, remaining);
  const mapsUrl = `https://www.google.com/maps?q=${hospital.latitude},${hospital.longitude}`;

  const chooseHospital = (id: string) => {
    const nextHospital = HOSPITALS.find((item) => item.id === id) ?? HOSPITALS[0];
    setHospitalId(id);
    setSelectedDate(nextHospital.availableDates[0]);
    setSelectedTime("");
    setSaved(false);
    setError("");
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!selectedDate || !selectedTime) {
      setError("Please select an available date and appointment time.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phone.replace(/\D/g, ""))) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    setSaved(true);
  };

  if (saved) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900">
        <div className="mx-auto max-w-xl">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-9">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-3xl text-emerald-600">✓</div>
            <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">Preview saved</p>
            <h1 className="mt-2 text-2xl font-bold">Appointment details captured</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">Your details are shown below as a UI demonstration. This preview does not send a booking to the hospital.</p>
            <div className="mt-6 rounded-2xl bg-slate-50 p-5 text-left">
              <p className="font-semibold">{hospital.name}</p>
              <p className="mt-1 text-sm text-slate-500">{hospital.address}</p>
              <div className="my-4 border-t border-slate-200" />
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><p className="text-xs text-slate-500">Representative</p><p className="mt-1 font-medium">{name}</p></div>
                <div><p className="text-xs text-slate-500">Mobile</p><p className="mt-1 font-medium">{phone}</p></div>
                <div><p className="text-xs text-slate-500">Date</p><p className="mt-1 font-medium">{formatDate(selectedDate)}</p></div>
                <div><p className="text-xs text-slate-500">Time</p><p className="mt-1 font-medium">{formatTime(selectedTime)}</p></div>
                <div><p className="text-xs text-slate-500">Organisation</p><p className="mt-1 font-medium">{organisation}</p></div>
                <div><p className="text-xs text-slate-500">Speciality</p><p className="mt-1 font-medium">{speciality}</p></div>
              </div>
            </div>
            <button type="button" onClick={() => setSaved(false)} className="mt-6 w-full rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700">Back to appointment form</button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-xl text-white">+</div>
            <div><p className="text-sm font-bold tracking-tight">Hospital Visits</p><p className="text-xs text-slate-500">Medical representative appointments</p></div>
          </div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">No login required</span>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-7 sm:px-6 sm:py-10">
        <div className="mb-7">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-700">MR appointment portal</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Book a hospital visit</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Choose a hospital, check its visit schedule and available capacity, then submit your appointment details.</p>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 font-bold text-blue-700">1</span>
                <div><h2 className="font-semibold">Select hospital</h2><p className="text-xs text-slate-500">Hospital schedules load when you select a hospital.</p></div>
              </div>
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-700">Hospital name</span>
                <select value={hospitalId} onChange={(event) => chooseHospital(event.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100">
                  {HOSPITALS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <div className="mt-4 rounded-xl bg-slate-50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div><p className="font-semibold">{hospital.name}</p><p className="mt-1 text-sm text-slate-500">{hospital.address}</p></div>
                  <span className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-slate-600">{hospital.city}</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div><p className="text-xs text-slate-500">Visiting hours</p><p className="mt-1 text-sm font-semibold">{formatTime(hospital.startTime)} – {formatTime(hospital.endTime)}</p></div>
                  <div><p className="text-xs text-slate-500">Slot duration</p><p className="mt-1 text-sm font-semibold">{hospital.slotDuration} minutes</p></div>
                  <div><p className="text-xs text-slate-500">Daily capacity left</p><p className="mt-1 text-sm font-semibold text-emerald-700">{remaining} of {hospital.dailyLimit}</p></div>
                </div>
                <a href={mapsUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-blue-700 hover:text-blue-900">↗ View hospital location on map</a>
              </div>
              <div className="mt-4">
                <p className="mb-2 text-sm font-medium text-slate-700">Available departments</p>
                <div className="flex flex-wrap gap-2">{hospital.departments.map((department) => <span key={department} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600">{department}</span>)}</div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 font-bold text-blue-700">2</span>
                <div><h2 className="font-semibold">Choose date and time</h2><p className="text-xs text-slate-500">Only dates configured by the hospital are shown.</p></div>
              </div>
              <p className="mb-2 text-sm font-medium text-slate-700">Available dates</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {hospital.availableDates.map((date) => (
                  <button key={date} type="button" onClick={() => { setSelectedDate(date); setSelectedTime(""); }}
                    className={`rounded-xl border px-3 py-3 text-left transition ${selectedDate === date ? "border-blue-600 bg-blue-50 ring-1 ring-blue-600" : "border-slate-200 bg-white hover:border-slate-400"}`}>
                    <span className="block text-sm font-semibold">{formatDate(date)}</span>
                    <span className="mt-1 block text-xs text-slate-500">Available</span>
                  </button>
                ))}
              </div>
              <div className="mt-5 flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-slate-700">Available time slots</p>
                <span className="text-xs text-slate-500">{availableSlots.length} slots shown</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {availableSlots.map((time) => (
                  <button key={time} type="button" onClick={() => setSelectedTime(time)}
                    className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${selectedTime === time ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-blue-400"}`}>
                    {formatTime(time)}
                  </button>
                ))}
              </div>
              {availableSlots.length === 0 && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">No appointment slots are currently available for this hospital.</p>}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 font-bold text-blue-700">3</span>
                <div><h2 className="font-semibold">Your details</h2><p className="text-xs text-slate-500">No account or password needed.</p></div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="sm:col-span-2"><span className="mb-2 block text-sm font-medium text-slate-700">Full name</span><input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter your full name" className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" /></label>
                <label><span className="mb-2 block text-sm font-medium text-slate-700">Mobile number</span><input required inputMode="numeric" maxLength={10} value={phone} onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="10-digit mobile number" className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" /></label>
                <label><span className="mb-2 block text-sm font-medium text-slate-700">Company / organisation</span><input required value={organisation} onChange={(event) => setOrganisation(event.target.value)} placeholder="Your company name" className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" /></label>
                <label><span className="mb-2 block text-sm font-medium text-slate-700">Product speciality</span><input required value={speciality} onChange={(event) => setSpeciality(event.target.value)} placeholder="e.g. Cardiology" className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" /></label>
                <label><span className="mb-2 block text-sm font-medium text-slate-700">Visit purpose <span className="font-normal text-slate-400">(optional)</span></span><input value={purpose} onChange={(event) => setPurpose(event.target.value)} placeholder="Brief reason for visit" className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" /></label>
              </div>
            </section>
            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={!selectedTime || availableSlots.length === 0} className="w-full rounded-xl bg-blue-700 px-5 py-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300">Save appointment details</button>
            <p className="text-center text-xs leading-5 text-slate-500">This is a UI-only preview. Hospital availability and appointments are sample data; submitting does not contact the hospital or reserve a real slot.</p>
          </div>

          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-6">
            <h2 className="font-semibold">Appointment summary</h2>
            <p className="mt-1 text-xs text-slate-500">Review your selection before submitting.</p>
            <div className="mt-5 space-y-4">
              <div><p className="text-xs text-slate-500">Hospital</p><p className="mt-1 text-sm font-semibold">{hospital.name}</p></div>
              <div className="border-t border-slate-100 pt-3"><p className="text-xs text-slate-500">Appointment date</p><p className="mt-1 text-sm font-semibold">{selectedDate ? formatDate(selectedDate) : "Not selected"}</p></div>
              <div className="border-t border-slate-100 pt-3"><p className="text-xs text-slate-500">Appointment time</p><p className="mt-1 text-sm font-semibold">{selectedTime ? formatTime(selectedTime) : "Choose a time slot"}</p></div>
              <div className="border-t border-slate-100 pt-3"><p className="text-xs text-slate-500">Representative</p><p className="mt-1 text-sm font-semibold">{name || "Not entered"}</p></div>
              <div className="border-t border-slate-100 pt-3"><p className="text-xs text-slate-500">Contact</p><p className="mt-1 text-sm font-semibold">{phone || "Not entered"}</p></div>
            </div>
            <div className="mt-5 rounded-xl bg-emerald-50 p-3 text-xs leading-5 text-emerald-800">No login required. Select a hospital to view its configured visit schedule and capacity.</div>
          </aside>
        </form>
      </div>
    </main>
  );
}
