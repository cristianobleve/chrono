import type { Metadata } from "next";
import { HomeLanding } from "@/components/marketing/HomeLanding";

export const metadata: Metadata = {
  title: "Chrono | Progetti, Issue, Nodes e Desktop Offline v3.0.0",
  description:
    "Chrono unifica gestione progetti, backlog issue, costi DDT, CRM clienti, 25 connettori Nodes, 17 tool MCP e client desktop Windows con database SQLite locale.",
  openGraph: {
    title: "Chrono v3.0.0",
    description:
      "Piattaforma ingegneristica unificata con PostgreSQL RLS, client desktop offline su SQLite locale e connector Rust.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Chrono v3.0.0",
    description:
      "Piattaforma ingegneristica unificata con PostgreSQL RLS, client desktop offline su SQLite locale e connector Rust.",
  },
};

export default function HomePage() {
  return <HomeLanding />;
}
