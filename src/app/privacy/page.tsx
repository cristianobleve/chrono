import type { Metadata } from "next";
import { PrivacyContent } from "@/components/marketing/PrivacyContent";

export const metadata: Metadata = {
  title: "Privacy e Cookie",
  description:
    "Informativa GDPR su consenso cookie, archiviazione locale SQLite, bundle desktop Chrono 3.0.0, Supabase RLS, OAuth su richiesta e chiavi API AI.",
  openGraph: {
    title: "Privacy e Cookie | Chrono",
    description:
      "Controllo granulare dei permessi GDPR, blocco preventivo degli script non essenziali e gestione locale SQLite in Chrono 3.0.0.",
  },
  twitter: {
    card: "summary",
    title: "Privacy e Cookie | Chrono",
    description:
      "Informativa privacy e controllo granulare dei cookie per Chrono Web e Desktop v3.0.0.",
  },
};

export default function PrivacyPage() {
  return <PrivacyContent />;
}
