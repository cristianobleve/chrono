import React from "react";
import { DownloadPortal } from "@/components/download/DownloadPortal";

export const metadata = {
  title: "Chrono Desktop Releases",
};

export default function InstallerPage() {
  return (
    <div className="min-h-screen w-full bg-[#09090b] text-white overflow-y-auto scroll-stable">
      <DownloadPortal compact />
    </div>
  );
}
