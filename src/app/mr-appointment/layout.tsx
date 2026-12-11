import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "MR Appointment – Medical Representative Check-in",
  description: "Medical representatives can register their details once and check in for appointments.",
};

// Standalone layout: no app header, navigation, or company context.
// The MR appointment page is a self-contained entry point outside the dashboard shell.
export default function MRAppointmentLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <main className="min-h-screen bg-[#0b0c10] text-white">{children}</main>;
}
