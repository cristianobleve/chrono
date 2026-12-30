import type { Metadata } from "next";
import { HomeEntryGate } from "@/components/marketing/HomeEntryGate";

export const metadata: Metadata = {
  title: "Chrono | Projects, Issues, Nodes & Offline Desktop v3.0.0",
  description:
    "Chrono unifies project management, issue backlogs, DDT costs, client CRM, 25 Node connectors, 17 MCP tools, and a Windows desktop client backed by local SQLite.",
  openGraph: {
    title: "Chrono v3.0.0",
    description:
      "Unified engineering platform with PostgreSQL RLS, local SQLite offline desktop client, and Rust connector.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Chrono v3.0.0",
    description:
      "Unified engineering platform with PostgreSQL RLS, local SQLite offline desktop client, and Rust connector.",
  },
};

export default function HomePage() {
  return <HomeEntryGate />;
}
