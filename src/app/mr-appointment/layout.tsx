import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "MR Appointment – Medical Representative Check-in",
  description: "Medical representative appointment check-in page (standalone).",
};

// Standalone segment layout — completely outside the original app shell.
// No AppHeader, no navigation, no company/auth context.
export default function MRAppointmentLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <main className="min-h-screen bg-[#0b0c10] text-white">{children}</main>;
}
