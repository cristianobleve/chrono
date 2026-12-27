import React from "react";
import type { Metadata } from "next";
import { DemoWorkspaceShell } from "@/components/rework/DemoWorkspaceShell";

export const metadata: Metadata = {
  title: "Workspace Preview | Chrono",
  description: "Workspace Chrono collegato ai dati reali e alle automazioni Nodes.",
};

export default function ReworkDemoPage() {
  return <DemoWorkspaceShell mode="standalone" />;
}
