import type { Metadata } from "next";
import { MethodContent } from "@/components/marketing/MethodContent";

export const metadata: Metadata = {
  title: "Method",
  description: "Come pianificare milestone, prioritizzare issue ed eseguire il lavoro senza attrito con il metodo Chrono.",
};

export default function MethodPage() {
  return <MethodContent />;
}
