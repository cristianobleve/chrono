import type { Metadata } from "next";
import { ProductContent } from "@/components/marketing/ProductContent";

export const metadata: Metadata = {
  title: "Product",
  description: "Projects, issue backlogs, timeline, and Chrono Agent in one unified operating system for engineering teams.",
};

export default function ProductPage() {
  return <ProductContent />;
}
