import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "MR Master – Check-in Controls",
  description: "MR check-in limits, weekly availability, and duplicate restrictions.",
};

// Standalone segment layout — completely outside the original app shell.
// No AppHeader, no navigation, no company/auth context. Not login-protected.
export default function MRMasterLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <main className="min-h-screen bg-[#0b0c10] text-white">{children}</main>;
}
