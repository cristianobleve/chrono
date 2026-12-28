import type { Metadata } from "next";
import { DownloadPortal } from "@/components/download/DownloadPortal";

export const metadata: Metadata = {
  title: "Installer Custom Chrono v3.0.0",
  description:
    "Installa Chrono v3.0.0 tramite Bundle Unico Windows x64 scegliendo tra Installazione Completa (Dashboard + Connector Locale) o Installazione Parziale (solo Dashboard).",
  openGraph: {
    title: "Installer Custom Chrono v3.0.0",
    description:
      "Scelta modulare tra Installazione Completa (Dashboard + Connector) e Installazione Parziale (solo Dashboard su SQLite locale).",
    type: "website",
  },
};

export default function InstallerPage() {
  return <DownloadPortal compact />;
}
