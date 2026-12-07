import React from "react";
import { MarketingChrome } from "@/components/marketing/MarketingChrome";
import { DownloadPortal } from "@/components/download/DownloadPortal";

export const metadata = {
  title: "Download Chrono Desktop v2.0.0",
  description:
    "Scarica l'installer NSIS, l'eseguibile portatile o il pacchetto MSI di Chrono Desktop v2.0.0 per Windows x64.",
};

export default function DownloadPage() {
  return (
    <MarketingChrome>
      <DownloadPortal />
    </MarketingChrome>
  );
}
