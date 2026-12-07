import { siteUrl } from "@/lib/site";
import type { Metadata, Viewport } from "next";
import "@fontsource-variable/sora";
import "@fontsource-variable/montserrat";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { ServiceWorker } from "@/components/service-worker";

const defaultUrl = siteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title: { default: "Elements Defence", template: "%s | Elements Defence" },
  description: "Jobs, trades and quotes for Elements Defence.",
  appleWebApp: { capable: true, title: "Elements", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#008036",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-AU">
      <body className="min-h-dvh">
        {children}
        <Toaster position="top-center" richColors />
        <ServiceWorker />
      </body>
    </html>
  );
}
