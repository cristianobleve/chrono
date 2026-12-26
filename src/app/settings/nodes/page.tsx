"use client";

import React from "react";
import { NodesSettingsView } from "@/components/nodes/NodesSettingsView";

export default function NodesSettingsPage() {
  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <NodesSettingsView />
    </div>
  );
}
