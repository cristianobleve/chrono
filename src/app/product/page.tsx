import type { Metadata } from "next";
import { ProductContent } from "@/components/marketing/ProductContent";

export const metadata: Metadata = {
  title: "Product",
  description: "Progetti, backlog issue, timeline e Chrono Agent in un unico sistema operativo per team tecnici.",
};

export default function ProductPage() {
  return <ProductContent />;
}
