"use client";

import { useState } from "react";
import { ArrowRight, CalendarDays, CheckCircle2, Clock3, MapPin, ShieldCheck, Stethoscope, X } from "lucide-react";

export default function MedicalRepresentativePortal() {
  const [isLoginOpen, setIsLoginOpen] = useState(true);
  const [mobile, setMobile] = useState("");
  const [notice, setNotice] = useState("");

  const handleContinue = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice("The login interface is ready. OTP delivery and verification will be connected in Phase 2; no OTP has been sent.");
  };

  return (
    <main className="min-h-screen bg-[#080d16] text-slate-100">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute -right-24 top-1/3 h-96 w-96 rounded-full bg-blue-600/10 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col px-5 py-6 sm:px-8 lg:px-10">
        <header className="flex items-center justify-between border-b border-white/10 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-200">
              <Stethoscope size={22} />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-wide text-white">ACHATT HOSPITAL</p>
              <p className="text-xs text-slate-400">Medical Representative Portal</p>
            </div>
          </div>
          <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1.5 text-xs font-medium text-cyan-200">
            MR ACCESS
          </span>
        </header>

        <section className="grid flex-1 items-center gap-12 py-12 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
          <div className="max-w-2xl">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-300">
              <ShieldCheck size={14} className="text-emerald-300" />
              Dedicated hospital visitor access
            </p>
            <h1 className="max-w-xl text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
              Your hospital visit,
              <span className="block text-cyan-200">without the waiting.</span>
            </h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-slate-400">
              Book a visit in advance and check in when you arrive at the hospital. This portal is exclusively for registered medical representatives.
            </p>
            <button
              type="button"
              onClick={() => setIsLoginOpen(true)}
              className="mt-8 inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200"
            >
              MR sign in <ArrowRight size={17} />
            </button>
            <p className="mt-4 text-xs text-slate-500">Hospital staff access the regular hospital application separately.</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/20">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-400/10 text-blue-200">
                <CalendarDays size={21} />
              </div>
              <h2 className="mt-5 text-lg font-semibold text-white">Book an appointment</h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">Choose from the hospital's available dates and time slots.</p>
            </div>
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/20">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-400/10 text-emerald-200">
                <MapPin size={21} />
              </div>
              <h2 className="mt-5 text-lg font-semibold text-white">Quick location check-in</h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">Check in at the hospital when your appointment is eligible.</p>
            </div>
            <div className="hidden rounded-3xl border border-white/10 bg-white/[0.04] p-6 sm:col-span-2 lg:block">
              <div className="flex items-center gap-3 text-slate-300">
                <Clock3 size={18} className="text-cyan-200" />
                <span className="text-sm">Appointment availability is managed by the hospital.</span>
              </div>
            </div>
          </div>
        </section>

        <footer className="border-t border-white/10 py-5 text-center text-xs text-slate-500">
          Secure access for registered medical representatives
        </footer>
      </div>

      {isLoginOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 px-4 py-8 backdrop-blur-sm" role="presentation">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="mr-login-title"
            className="relative w-full max-w-md rounded-3xl border border-white/10 bg-[#111a29] p-6 shadow-2xl shadow-black/50 sm:p-8"
          >
            <button
              type="button"
              onClick={() => { setIsLoginOpen(false); setNotice(""); }}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/10 hover:text-white"
              aria-label="Close login"
            >
              <X size={19} />
            </button>

            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-300/10 text-cyan-200">
              <Stethoscope size={23} />
            </div>
            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-200">Medical representative</p>
            <h2 id="mr-login-title" className="mt-2 text-2xl font-semibold text-white">Sign in to continue</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">Enter the mobile number registered with the hospital.</p>

            <form onSubmit={handleContinue} className="mt-7 space-y-4">
              <label htmlFor="mr-mobile" className="block text-sm font-medium text-slate-200">Mobile number</label>
              <div className="flex overflow-hidden rounded-xl border border-white/10 bg-[#0b1220] focus-within:border-cyan-300/60">
                <span className="flex items-center border-r border-white/10 px-3 text-sm text-slate-400">+91</span>
                <input
                  id="mr-mobile"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  pattern="[6-9][0-9]{9}"
                  required
                  value={mobile}
                  onChange={(event) => { setMobile(event.target.value.replace(/\D/g, "").slice(0, 10)); setNotice(""); }}
                  placeholder="10-digit mobile number"
                  className="min-w-0 flex-1 bg-transparent px-4 py-3.5 text-sm text-white outline-none placeholder:text-slate-600"
                />
              </div>
              <button
                type="submit"
                disabled={mobile.length !== 10 || !/^[6-9][0-9]{9}$/.test(mobile)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-300 px-4 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Continue <ArrowRight size={17} />
              </button>
            </form>

            {notice && (
              <div className="mt-4 flex gap-2 rounded-xl border border-amber-300/20 bg-amber-300/10 p-3 text-xs leading-5 text-amber-100" role="status">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                <span>{notice}</span>
              </div>
            )}
            <p className="mt-6 text-center text-xs leading-5 text-slate-500">Only hospital-approved medical representatives can access this portal.</p>
          </section>
        </div>
      )}
    </main>
  );
}
