"use client";

import {
  ChangeEvent,
  FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { MrProfile, MrAppointment } from "@/types/mr";

const BASE = "/api/mr-appointments";

const getToday = () => new Date().toISOString().split("T")[0];
const getNowTime = () => new Date().toLocaleTimeString("en-IN", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const digitsOnly = (value: string) => value.replace(/\D/g, "");
const isValidPhone = (value: string) => /^[6-9]\d{9}$/.test(digitsOnly(value));

function formatDateTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

type Step = "lookup" | "details" | "checkedIn";
type DetailsMode = "register" | "profile";

export default function MRAppointmentPage() {
  const [step, setStep] = useState<Step>("lookup");
  const [mode, setMode] = useState<DetailsMode>("register");
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");

  // Registration / profile form fields
  const [form, setForm] = useState({
    name: "",
    email: "",
    qualification: "",
    registrationNumber: "",
    clinicHospital: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    purpose: "",
  });

  const [profile, setProfile] = useState<MrProfile | null>(null);
  const [appointments, setAppointments] = useState<MrAppointment[]>([]);
  const [checkingPhone, setCheckingPhone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const clearMessages = () => { setMessage(""); setError(""); };

  const clearForm = () => setForm({
    name: "", email: "", qualification: "", registrationNumber: "",
    clinicHospital: "", address: "", city: "", state: "", pincode: "", purpose: "",
  });

  const handlePhoneChange = (value: string) => {
    setPhone(value);
    if (phoneError) setPhoneError("");
  };

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    clearMessages();
    const normalized = digitsOnly(phone);
    if (!isValidPhone(phone)) {
      setPhoneError("Enter a valid 10-digit mobile number.");
      return;
    }

    setCheckingPhone(true);
    try {
      const response = await fetch(`${BASE}?phone=${encodeURIComponent(normalized)}`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to look up MR details");
      }

      if (data.profile) {
        setProfile(data.profile as MrProfile);
        setAppointments((data.appointments ?? []) as MrAppointment[]);
        setMode("profile");
        setStep("details");
        setMessage(`Welcome back, ${data.profile.name}.`);
      } else {
        setProfile(null);
        setAppointments([]);
        setMode("register");
        setStep("details");
        setMessage("New MR? Please enter your details once.");
      }
    } catch (lookupError: unknown) {
      setError(lookupError instanceof Error ? lookupError.message : "Failed to look up MR details");
    } finally {
      setCheckingPhone(false);
    }
  };

  const handleInputChange = (key: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
  };

  const handleSaveAndCheckIn = async (e: FormEvent) => {
    e.preventDefault();
    clearMessages();

    const normalized = digitsOnly(phone);
    if (!isValidPhone(phone)) {
      setPhoneError("Enter a valid 10-digit mobile number.");
      return;
    }
    if (!form.name.trim()) {
      setError("Name is required.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(BASE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: normalized,
          name: form.name.trim(),
          email: form.email.trim() || null,
          qualification: form.qualification.trim() || null,
          registration_number: form.registrationNumber.trim() || null,
          clinic_hospital: form.clinicHospital.trim() || null,
          address: form.address.trim() || null,
          city: form.city.trim() || null,
          state: form.state.trim() || null,
          pincode: form.pincode.trim() || null,
          purpose: form.purpose.trim() || null,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to save appointment");
      }

      setProfile(data.profile as MrProfile);
      setAppointments([data.appointment as MrAppointment, ...(appointments as MrAppointment[])]);
      setStep("checkedIn");
      setMessage(`Checked in at ${getNowTime()}. Your appointment is saved.`);
      clearForm();
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "Failed to save appointment");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateDetails = async (e: FormEvent) => {
    e.preventDefault();
    clearMessages();
    if (!profile) return;
    if (!form.name.trim()) {
      setError("Name is required.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(BASE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: profile.phone,
          name: form.name.trim(),
          email: form.email.trim() || null,
          qualification: form.qualification.trim() || null,
          registration_number: form.registrationNumber.trim() || null,
          clinic_hospital: form.clinicHospital.trim() || null,
          address: form.address.trim() || null,
          city: form.city.trim() || null,
          state: form.state.trim() || null,
          pincode: form.pincode.trim() || null,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to update details");
      }

      setProfile(data.profile as MrProfile);
      setMode("profile");
      setMessage("Details updated.");
    } catch (updateError: unknown) {
      setError(updateError instanceof Error ? updateError.message : "Failed to update details");
    } finally {
      setSaving(false);
    }
  };

  const handleCheckInAgain = async () => {
    if (!profile) return;
    clearMessages();
    setSaving(true);
    try {
      const response = await fetch(BASE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: profile.phone,
          name: profile.name,
          email: profile.email,
          qualification: profile.qualification,
          registration_number: profile.registration_number,
          clinic_hospital: profile.clinic_hospital,
          address: profile.address,
          city: profile.city,
          state: profile.state,
          pincode: profile.pincode,
          purpose: "Follow-up visit",
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to check in");
      }

      setAppointments([data.appointment as MrAppointment, ...appointments]);
      setMessage(`Checked in again at ${getNowTime()}.`);
    } catch (checkInError: unknown) {
      setError(checkInError instanceof Error ? checkInError.message : "Failed to check in");
    } finally {
      setSaving(false);
    }
  };

  const handleStartOver = () => {
    setStep("lookup");
    setMode("register");
    setProfile(null);
    setAppointments([]);
    setPhone("");
    setPhoneError("");
    clearForm();
    clearMessages();
  };

  const isRegisterStep = step === "details" && mode === "register";
  const isProfileStep = step === "details" && mode === "profile";

  return (
    <div className="mx-auto max-w-md px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2">
          <div className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white tracking-wide uppercase">
            MR Appointment
          </div>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-white">{step === "checkedIn" ? "Check-in Complete" : "Medical Representative Check-in"}</h1>
        <p className="mt-1 text-sm text-neutral-400">
          {step === "checkedIn"
            ? "Your appointment has been saved in the database."
            : "Enter your registered mobile number. First-time visitors enter their details once; next time, just check in."}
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

      {/* Step 1: Phone lookup */}
      {step === "lookup" && (
        <div className="rounded-xl border border-neutral-800 bg-neutral-900 p-6 sm:p-8 shadow-xl">
          <h2 className="mb-4 text-sm font-semibold text-neutral-300 uppercase tracking-wider">Find your profile</h2>
          <form onSubmit={handleLookup} className="space-y-3">
            <div>
              <label className="block mb-1.5 text-xs font-medium text-neutral-400">Mobile number</label>
              <input
                type="tel"
                maxLength={10}
                value={phone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {phoneError && <p className="mt-1.5 text-xs text-red-400">{phoneError}</p>}
            </div>
            <button
              type="submit"
              disabled={checkingPhone || !isValidPhone(phone)}
              className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {checkingPhone ? "Looking up..." : "Continue"}
            </button>
          </form>
        </div>
      )}

      {/* Step 2: Details / profile */}
      {step === "details" && (
        <div className="rounded-xl border border-neutral-800 bg-neutral-900 p-6 sm:p-8 shadow-xl">
          {isProfileStep && (
            <>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-neutral-300 uppercase tracking-wider">Welcome back</h2>
                  <p className="text-base font-medium text-white">{profile?.name}</p>
                </div>
                <button
                  onClick={() => setMode("register")}
                  className="text-xs font-medium text-blue-400 hover:text-blue-300 underline"
                >
                  Update details
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 mb-4 text-sm">
                <div>
                  <p className="text-xs text-neutral-500 mb-1">Clinic / Hospital</p>
                  <p className="text-neutral-300 truncate" title={profile?.clinic_hospital ?? "—"}>
                    {profile?.clinic_hospital || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 mb-1">Registration no.</p>
                  <p className="text-neutral-300" title={profile?.registration_number ?? "—"}>
                    {profile?.registration_number || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 mb-1">Qualification</p>
                  <p className="text-neutral-300 truncate" title={profile?.qualification ?? "—"}>
                    {profile?.qualification || "—"}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs text-neutral-500 mb-1">Address</p>
                  <p className="text-neutral-300 truncate" title={`${profile?.city}, ${profile?.state} ${profile?.pincode}`}>
                    {[profile?.city, profile?.state, profile?.pincode].filter(Boolean).join(", ") || "—"}
                  </p>
                </div>
              </div>

              {appointments.length > 0 && (
                <div className="mb-4">
                  <h3 className="mb-2 text-xs font-semibold text-neutral-400 uppercase tracking-wider">Recent check-ins</h3>
                  <div className="rounded-lg border border-neutral-800 bg-[#0b0c10] overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-neutral-800/50">
                          <th className="px-3 py-2 text-left text-xs font-medium text-neutral-400">Date</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-neutral-400">Time</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-neutral-400">Purpose</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-800">
                        {appointments.slice(0, 5).map((a) => (
                          <tr key={a.id} className="hover:bg-neutral-800/30">
                            <td className="px-3 py-2 text-neutral-300">{new Date(a.appointment_date).toLocaleDateString("en-IN")}</td>
                            <td className="px-3 py-2 text-neutral-300">{new Date(a.checked_in_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })}</td>
                            <td className="px-3 py-2 text-neutral-400 truncate" title={a.purpose ?? "—"}>
                              {a.purpose ?? "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-neutral-800">
                <button
                  onClick={handleCheckInAgain}
                  disabled={saving}
                  className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {saving ? "Checking in..." : "Check In Now"}
                </button>
              </div>
            </>
          )}

          {isRegisterStep && (
            <>
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-neutral-300 uppercase tracking-wider">Register your details</h2>
                <p className="mt-1 text-xs text-neutral-400">Enter once — we save it so you only check in from next time.</p>
              </div>

              <form onSubmit={handleSaveAndCheckIn} className="space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block mb-1.5 text-xs font-medium text-neutral-400">Full name <span className="text-red-500">*</span></label>
                    <input
                      name="name"
                      value={form.name}
                      onChange={handleInputChange("name")}
                      placeholder="Dr. R. Sharma"
                      className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block mb-1.5 text-xs font-medium text-neutral-400">Email</label>
                    <input
                      name="email"
                      type="email"
                      value={form.email}
                      onChange={handleInputChange("email")}
                      placeholder="you@clinic.com"
                      className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block mb-1.5 text-xs font-medium text-neutral-400">Qualification</label>
                    <input
                      name="qualification"
                      value={form.qualification}
                      onChange={handleInputChange("qualification")}
                      placeholder="MBBS, MD"
                      className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block mb-1.5 text-xs font-medium text-neutral-400">Medical council reg. no.</label>
                    <input
                      name="registrationNumber"
                      value={form.registrationNumber}
                      onChange={handleInputChange("registrationNumber")}
                      placeholder="e.g. TNMC 12345"
                      className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block mb-1.5 text-xs font-medium text-neutral-400">Clinic / Hospital</label>
                  <input
                    name="clinicHospital"
                    value={form.clinicHospital}
                    onChange={handleInputChange("clinicHospital")}
                    placeholder="Apollo Hospitals"
                    className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block mb-1.5 text-xs font-medium text-neutral-400">Address</label>
                  <input
                    name="address"
                    value={form.address}
                    onChange={handleInputChange("address")}
                    placeholder="Street address"
                    className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block mb-1.5 text-xs font-medium text-neutral-400">City</label>
                    <input
                      name="city"
                      value={form.city}
                      onChange={handleInputChange("city")}
                      placeholder="City"
                      className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block mb-1.5 text-xs font-medium text-neutral-400">State</label>
                    <input
                      name="state"
                      value={form.state}
                      onChange={handleInputChange("state")}
                      placeholder="State"
                      className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block mb-1.5 text-xs font-medium text-neutral-400">Pincode</label>
                    <input
                      name="pincode"
                      value={form.pincode}
                      onChange={handleInputChange("pincode")}
                      placeholder="Pincode"
                      className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block mb-1.5 text-xs font-medium text-neutral-400">Purpose of visit</label>
                  <input
                    name="purpose"
                    value={form.purpose}
                    onChange={handleInputChange("purpose")}
                    placeholder="e.g. Product introduction"
                    className="w-full rounded-lg border border-neutral-700 bg-[#0b0c10] px-3 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="pt-4 border-t border-neutral-800">
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {saving ? "Registering & checking in..." : "Register & Check In"}
                  </button>
                </div>
              </form>
            </>
          )}

          <div className="mt-6">
            <button
              onClick={handleStartOver}
              className="text-xs font-medium text-neutral-500 hover:text-neutral-300 underline"
            >
              Start over
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Checked in */}
      {step === "checkedIn" && (
        <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-6 sm:p-8 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-blue-600/20 p-2 text-blue-400">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7"/></svg>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-blue-300 uppercase tracking-wider">Checked in successfully</h2>
              <p className="text-white font-medium">{profile?.name || "MR"}</p>
            </div>
          </div>
          <p className="mt-3 text-sm text-neutral-400">
            Your details are saved. Appointment recorded at <span className="text-blue-300 font-mono">{getNowTime()}</span> on {new Date().toLocaleDateString("en-IN")}.
          </p>

          <div className="mt-6 rounded-lg border border-neutral-800 bg-neutral-900 p-4">
            <h3 className="mb-3 text-xs font-semibold text-neutral-400 uppercase tracking-wider">Your check-in history</h3>
            <div className="space-y-2">
              {appointments.slice(0, 5).map((a) => (
                <div key={a.id} className="flex items-center justify-between px-3 py-2 rounded-lg border border-neutral-800 bg-[#0b0c10]/50">
                  <div>
                    <p className="text-sm text-white">{new Date(a.appointment_date).toLocaleDateString("en-IN")}</p>
                    <p className="text-xs text-neutral-500">{a.purpose ?? "Visit"}</p>
                  </div>
                  <p className="text-sm font-mono text-blue-400">{new Date(a.checked_in_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })}</p>
                </div>
              ))}
              {appointments.length === 0 && (
                <p className="text-xs text-neutral-500">No past check-ins.</p>
              )}
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <button
              onClick={handleCheckInAgain}
              disabled={saving}
              className="rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2.5 text-sm font-medium text-neutral-300 transition hover:bg-neutral-800 disabled:opacity-50"
            >
              {saving ? "Working..." : "Check in again"}
            </button>
            <button
              onClick={handleStartOver}
              className="rounded-lg border border-neutral-700 bg-[#0b0c10] px-4 py-2.5 text-sm font-medium text-neutral-400 transition hover:bg-neutral-800"
            >
              Use another number
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
