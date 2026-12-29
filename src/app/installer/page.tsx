import type { Metadata } from "next";
import { DownloadPortal } from "@/components/download/DownloadPortal";

export const metadata: Metadata = {
  title: "Chrono v3.0.0 Custom Installer",
  description:
    "Install Chrono v3.0.0 via the Windows x64 Unified Bundle with modular Complete setup (Dashboard + Local Connector) or Partial setup (Dashboard only).",
  openGraph: {
    title: "Chrono v3.0.0 Custom Installer",
    description:
      "Modular choice between Complete setup (Dashboard + Connector) and Partial setup (Dashboard with local SQLite only).",
    type: "website",
  },
};

export default function InstallerPage() {
  return <DownloadPortal compact />;
}
