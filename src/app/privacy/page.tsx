import type { Metadata } from "next";
import { PrivacyContent } from "@/components/marketing/PrivacyContent";

export const metadata: Metadata = {
  title: "Privacy and Cookies",
  description:
    "GDPR notice covering cookie consent, local SQLite storage, Chrono 3.0.0 desktop bundle, Supabase RLS, on-demand OAuth, and AI API keys.",
  openGraph: {
    title: "Privacy and Cookies | Chrono",
    description:
      "Granular GDPR permission controls, pre-consent blocking of non-essential scripts, and local SQLite management in Chrono 3.0.0.",
  },
  twitter: {
    card: "summary",
    title: "Privacy and Cookies | Chrono",
    description:
      "Privacy notice and granular cookie controls for Chrono Web and Desktop v3.0.0.",
  },
};

export default function PrivacyPage() {
  return <PrivacyContent />;
}
