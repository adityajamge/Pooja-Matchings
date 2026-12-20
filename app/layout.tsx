import type { Metadata, Viewport } from "next";
import RegisterSW from "@/components/RegisterSW";
import { ConfirmProvider } from "@/components/Confirm";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pooja Matchings",
  description: "Supplier bills – photos, paid and unpaid",
  applicationName: "Pooja Matchings",
  appleWebApp: { capable: true, title: "Pooja Matchings", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: { url: "/icons/apple-touch-icon.png", sizes: "180x180" },
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#1d5fe0",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ConfirmProvider>{children}</ConfirmProvider>
        <RegisterSW />
      </body>
    </html>
  );
}
