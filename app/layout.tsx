import type { Metadata, Viewport } from "next";
import RegisterSW from "@/components/RegisterSW";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pooja Matchings",
  description: "Supplier bills – photos, paid and unpaid",
  applicationName: "Pooja Matchings",
  appleWebApp: { capable: true, title: "Pooja Matchings", statusBarStyle: "default" },
  icons: { icon: "/pwa-icon/192", apple: "/pwa-icon/180" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#8b1e3f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
