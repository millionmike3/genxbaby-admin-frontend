import "./globals.css";
import type { Metadata } from "next";
import AuthShell from "@/components/auth/AuthShell";

export const metadata: Metadata = {
  title: "GX Pricing Engine | Institutional Financial Intelligence",
  description:
    "Institutional-grade financial pricing, risk analytics, and market intelligence.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#080D16] font-rounded text-slate-100 antialiased">
        <AuthShell>{children}</AuthShell>
      </body>
    </html>
  );
}
