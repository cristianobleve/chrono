import type { Metadata } from "next";
import { DownloadPortal } from "@/components/download/DownloadPortal";

export const metadata: Metadata = {
  title: "Download Chrono Unified Bundle v3.0.0",
  description:
    "Download the Chrono v3.0.0 Unified Bundle for Windows x64 with modular installer (Dashboard + Local Connector or Dashboard only), portable chrono_desktop.exe, and chrono-connector.exe.",
  openGraph: {
    title: "Download Chrono v3.0.0",
    description:
      "Windows x64 Unified Bundle (Chrono_3.0.0_x64-setup.exe), portable executable, chrono-connector.exe, and Winget package Cristiano.Chrono.",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Download Chrono v3.0.0",
    description:
      "Windows x64 Unified Bundle (Chrono_3.0.0_x64-setup.exe), portable executable, and chrono-connector.exe.",
  },
};

export default function DownloadPage() {
  return <DownloadPortal />;
}
