import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://ais-sovereign-demo.example'),
  title: "Sovereign AIS | Maritime Vessel Anomaly Detection",
  description: "AI-powered maritime anomaly detection for Australia's borders. Detecting AIS spoofing, dark vessels, rendezvous, and suspicious behaviours using public AMSA data. A sovereign Australian capability demonstration.",
  icons: {
    icon: "/favicon.ico",
  },
  openGraph: {
    title: "Sovereign Maritime Vessel Anomaly Detection",
    description: "Turning public AIS data into actionable intelligence for fisheries enforcement, sanctions evasion monitoring, and border security. Australian capability for maritime domain awareness.",
    images: [{ url: "/globe.svg" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#0a1628] text-white">
        {children}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
