import type { Metadata } from "next";
import { WebSetupWizard } from "@/components/setup/WebSetupWizard";

export const metadata: Metadata = {
  title: "Instance Setup",
  description:
    "Configure Chrono Web, Supabase, Cloudflare R2 object storage, SMTP email, AI keys, and OAuth providers.",
};

export default function SetupPage() {
  return <WebSetupWizard />;
}
