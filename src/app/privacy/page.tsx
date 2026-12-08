import { PrivacyContent } from "@/components/marketing/PrivacyContent";

export const metadata = {
  title: "Privacy Policy",
  description:
    "Full privacy notice covering data handling, Google OAuth authentication, local SQLite storage, Supabase sync, and AI API keys in Chrono.",
};

export default function PrivacyPage() {
  return <PrivacyContent />;
}
