import React from "react";
import { DownloadPortal } from "@/components/download/DownloadPortal";

export const metadata = {
  title: "Download Chrono Desktop v2.0.0",
  description:
    "Scarica Chrono Desktop v2.0.0 per Windows x64 (Winget, installer NSIS, eseguibile portatile, MSI) o compila da sorgente su macOS e Linux.",
};

export default function DownloadPage() {
  return <DownloadPortal />;
}
