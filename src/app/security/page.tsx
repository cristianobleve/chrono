import type { Metadata } from "next";
import { SecurityContent } from "@/components/marketing/SecurityContent";

export const metadata: Metadata = {
  title: "Security",
  description: "Architettura di sicurezza, PostgreSQL RLS, isolamento workspace e storage crittografato in Chrono.",
};

export default function SecurityPage() {
  return <SecurityContent />;
}
