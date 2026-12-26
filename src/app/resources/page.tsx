import type { Metadata } from "next";
import { ResourcesContent } from "@/components/marketing/ResourcesContent";

export const metadata: Metadata = {
  title: "Resources",
  description: "Guide rapide, scorciatoie da tastiera, integrazioni API e documentazione operativa di Chrono.",
};

export default function ResourcesPage() {
  return <ResourcesContent />;
}
