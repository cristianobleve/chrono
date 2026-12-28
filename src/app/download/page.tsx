import type { Metadata } from "next";
import { DownloadPortal } from "@/components/download/DownloadPortal";

export const metadata: Metadata = {
  title: "Download Chrono Bundle Unico v3.0.0",
  description:
    "Scarica il Bundle Unico Chrono v3.0.0 per Windows x64 con installer modulare (Dashboard + Connector Locale oppure solo Dashboard), eseguibile portatile chrono_desktop.exe e chrono-connector.exe.",
  openGraph: {
    title: "Download Chrono v3.0.0",
    description:
      "Bundle Unico Windows x64 (Chrono_3.0.0_x64-setup.exe), eseguibile portatile, chrono-connector.exe e pacchetto Winget Cristiano.Chrono.",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Download Chrono v3.0.0",
    description:
      "Bundle Unico Windows x64 (Chrono_3.0.0_x64-setup.exe), eseguibile portatile e chrono-connector.exe.",
  },
};

export default function DownloadPage() {
  return <DownloadPortal />;
}
